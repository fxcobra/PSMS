"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { LogIn, Mail, Lock } from "lucide-react";
import { getSession, signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export default function LoginClient() {
  const { systemName } = useConfig();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setIsSubmitting(false);

    if (!result || result.error) {
      setError("Invalid email or password");
      return;
    }

    const session = await getSession();
    const role = (session?.user as any)?.role as string | undefined;
    const from = searchParams.get("from");

    if (from) {
      router.push(from);
      return;
    }

    if (role === "CUSTOMER") {
      router.push("/storefront");
      return;
    }
    if (role === "RIDER") {
      router.push("/logistics/rider");
      return;
    }
    if (role === "AGENT") {
      router.push("/agent/fulfillment");
      return;
    }

    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />

      <main className="pt-28 px-6 pb-16">
        <div className="max-w-[520px] mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card rounded-[2.5rem] p-8 md:p-10 border border-white/5 shadow-premium inner-glow"
          >
            <div className="flex items-start justify-between gap-6 mb-10">
              <div>
                <span className="text-primary font-black tracking-[0.2em] text-[10px] uppercase block mb-3">Secure Access</span>
                <h1 className="text-4xl font-black tracking-tight text-white">
                  Sign in to <span className="text-primary">{systemName}</span>
                </h1>
                <p className="text-on-surface-variant mt-3">Use your staff or customer credentials to continue.</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
                <LogIn className="h-7 w-7" />
              </div>
            </div>

            <form onSubmit={onSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Email</label>
                <div className="relative">
                  <Mail className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl py-4 pl-12 pr-5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/30 transition-all"
                    placeholder="you@company.com"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Password</label>
                <div className="relative">
                  <Lock className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl py-4 pl-12 pr-5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/30 transition-all"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {error && (
                <div className="bg-error/10 border border-error/20 rounded-2xl p-4">
                  <p className="text-sm font-bold text-error">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:hover:scale-100 disabled:hover:shadow-primary/20"
              >
                {isSubmitting ? "Signing In..." : "Sign In"}
              </button>
            </form>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

