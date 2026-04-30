import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";
import { defaultPolicyForRole } from "@/lib/accessCatalog";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/auth/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Invalid credentials");
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        if (!user || !user.password) {
          throw new Error("Invalid credentials");
        }

        const isPasswordCorrect = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isPasswordCorrect) {
          throw new Error("Invalid credentials");
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
      }
      if (trigger === "update" && session?.user) {
        if (typeof session.user.name === "string") token.name = session.user.name;
        if (typeof session.user.email === "string") token.email = session.user.email;
      }
      const role = (token as any).role as string | undefined;
      if (role) {
        const rolePolicyModel = (prisma as any).rolePolicy as
          | { findUnique: (args: any) => Promise<any> }
          | undefined;
        const policy = rolePolicyModel
          ? await rolePolicyModel
              .findUnique({
                where: { role: role as any },
                select: { allowedPrefixes: true, allowedNavHrefs: true, updatedAt: true },
              })
              .catch(() => null)
          : null;
        const fallback = defaultPolicyForRole(role);
        const uniq = (arr: any[]) => Array.from(new Set(arr.map((x) => String(x)).filter(Boolean)));
        const dbPrefixes = Array.isArray(policy?.allowedPrefixes) ? policy.allowedPrefixes : null;
        const dbNavHrefs = Array.isArray(policy?.allowedNavHrefs) ? policy.allowedNavHrefs : null;

        const mergedPrefixes =
          role === "MANAGER" && dbPrefixes
            ? uniq([...(fallback.allowedPrefixes || []), ...dbPrefixes])
            : dbPrefixes || fallback.allowedPrefixes;

        const mergedNavHrefs =
          role === "MANAGER" && dbNavHrefs
            ? uniq([...(fallback.allowedNavHrefs || []), ...dbNavHrefs])
            : dbNavHrefs || fallback.allowedNavHrefs;

        const withReportHub =
          mergedNavHrefs.some((h) => typeof h === "string" && (h === "/reports/financial" || h.startsWith("/reports/")))
            ? uniq([...mergedNavHrefs, "/reports"])
            : mergedNavHrefs;

        (token as any).policy = {
          allowedPrefixes: mergedPrefixes,
          allowedNavHrefs: withReportHub,
          updatedAt: policy?.updatedAt ? new Date(policy.updatedAt).toISOString() : null,
        };
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role ?? "CUSTOMER";
        session.user.id = token.id ?? "";
        session.user.name = (token as any).name ?? session.user.name;
        session.user.email = (token as any).email ?? session.user.email;
        (session.user as any).policy = (token as any).policy ?? null;
      }
      return session;
    },
  },
};
