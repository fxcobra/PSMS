import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { canAccessPath, isAppRole } from "@/lib/rbac";

const protectedPrefixes = [
  "/dashboard",
  "/inventory",
  "/batches",
  "/reports",
  "/admin",
  "/agent",
  "/logistics",
  "/notifications",
  "/settings",
  "/search",
  "/orders",
];

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!startsWithAny(pathname, protectedPrefixes)) {
    return NextResponse.next();
  }

  const token = await getToken({ req });

  if (!token) {
    const url = new URL("/auth/login", req.url);
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  const role = (token as any).role as string | undefined;
  if (!isAppRole(role)) return NextResponse.redirect(new URL("/auth/login", req.url));

  const policy = (token as any).policy as any;
  const policyPrefixes = Array.isArray(policy?.allowedPrefixes) ? (policy.allowedPrefixes as any[]).map((x) => String(x)) : [];
  const allowedByPolicy = policyPrefixes.length ? startsWithAny(pathname, policyPrefixes) : null;

  if (pathname === "/reports" && allowedByPolicy === false && policyPrefixes.some((p) => p.startsWith("/reports/"))) {
    return NextResponse.next();
  }

  if (allowedByPolicy === false || (allowedByPolicy === null && !canAccessPath(role, pathname))) {
    return NextResponse.redirect(new URL(role === "CUSTOMER" ? "/storefront" : "/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/inventory/:path*",
    "/batches/:path*",
    "/reports/:path*",
    "/admin/:path*",
    "/agent/:path*",
    "/logistics/:path*",
    "/notifications/:path*",
    "/settings/:path*",
    "/search/:path*",
    "/orders/:path*",
  ],
};
