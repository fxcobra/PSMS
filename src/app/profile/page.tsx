"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { motion } from "framer-motion";
import { ShieldCheck, User, Mail, Smartphone, MapPin, CreditCard, LogOut, CheckCircle2, AlertCircle, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { getProfileContact, getProfileOverview, updateProfileAccount, updateProfileContact } from "@/app/actions/profile";

export default function ProfilePage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [overview, setOverview] = useState<any>(null);
  const [contact, setContact] = useState<any>(null);
  const [accountName, setAccountName] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [accountStatusText, setAccountStatusText] = useState<string | null>(null);
  const [accountErrorText, setAccountErrorText] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [deliveryAddress1, setDeliveryAddress1] = useState("");
  const [deliveryAddress2, setDeliveryAddress2] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryRegion, setDeliveryRegion] = useState("");
  const [deliveryLandmark, setDeliveryLandmark] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user?.id) {
      router.push("/auth/login");
      return;
    }

    setAccountName(session.user.name || "");
    setAccountEmail(session.user.email || "");

    let mounted = true;
    (async () => {
      const [res, c] = await Promise.all([getProfileOverview(session.user.id), getProfileContact()]);
      if (!mounted) return;
      setOverview(res.success ? res.data : null);
      const cd = c.success ? (c.data as any) : null;
      setContact(cd);
      setPhone(cd?.phone || "");
      setDeliveryAddress1(cd?.deliveryAddress1 || "");
      setDeliveryAddress2(cd?.deliveryAddress2 || "");
      setDeliveryCity(cd?.deliveryCity || "");
      setDeliveryRegion(cd?.deliveryRegion || "");
      setDeliveryLandmark(cd?.deliveryLandmark || "");
      setDeliveryInstructions(cd?.deliveryInstructions || "");
    })();

    return () => {
      mounted = false;
    };
  }, [session?.user?.id, status]);

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />

      <main className="pt-28 pb-24 px-6 md:px-10 max-w-[1800px] mx-auto space-y-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-4xl md:text-5xl font-black tracking-tight text-white">
              Profile
            </motion.h1>
            <p className="text-on-surface-variant mt-2">Account details and activity.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-primary/10 border border-primary/20 px-6 py-4 rounded-xl flex items-center gap-4">
              <ShieldCheck className="text-primary h-6 w-6" />
              <div>
                <p className="text-white font-bold text-sm">Status</p>
                <p className="text-primary text-xs font-medium">Verified</p>
              </div>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: "/storefront" })}
              className="px-6 py-4 bg-error/10 text-error border border-error/20 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-error/20 transition-all"
              type="button"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-7 glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
            <h2 className="text-2xl font-bold text-white mb-6">Account</h2>
            <div className="space-y-4">
              <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-4 flex items-center gap-3">
                <User className="h-4 w-4 text-primary" />
                <input
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="bg-transparent outline-none text-white font-medium w-full"
                  placeholder="Full name"
                  type="text"
                />
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-4 flex items-center gap-3">
                <Mail className="h-4 w-4 text-primary" />
                <input
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  className="bg-transparent outline-none text-white font-medium w-full"
                  placeholder="Email"
                  type="email"
                />
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-5 space-y-3">
                <p className="text-xs font-black uppercase tracking-widest text-on-surface-variant">Change Password</p>
                <input
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Current password"
                  type="password"
                />
                <input
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="New password"
                  type="password"
                />
                <input
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Confirm new password"
                  type="password"
                />
                {accountErrorText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
                    <AlertCircle className="h-5 w-5 text-error mt-0.5" />
                    <p className="text-sm text-error font-semibold">{accountErrorText}</p>
                  </div>
                ) : null}
                {accountStatusText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
                    <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                    <p className="text-sm text-primary font-semibold">{accountStatusText}</p>
                  </div>
                ) : null}
                <button
                  onClick={async () => {
                    setIsSavingAccount(true);
                    setAccountErrorText(null);
                    setAccountStatusText(null);
                    if (newPassword || confirmPassword) {
                      if (!currentPassword) {
                        setAccountErrorText("Current password is required.");
                        setIsSavingAccount(false);
                        return;
                      }
                      if (newPassword !== confirmPassword) {
                        setAccountErrorText("New password and confirmation do not match.");
                        setIsSavingAccount(false);
                        return;
                      }
                    }
                    const payload: any = {};
                    const nextName = accountName.trim();
                    const nextEmail = accountEmail.trim();
                    if (nextName && nextName !== (session?.user?.name || "")) payload.name = nextName;
                    if (nextEmail && nextEmail !== (session?.user?.email || "")) payload.email = nextEmail;
                    if (newPassword) {
                      payload.currentPassword = currentPassword;
                      payload.newPassword = newPassword;
                    }

                    const res = await updateProfileAccount(payload);
                    if (!res.success) {
                      setAccountErrorText(typeof res.error === "string" ? res.error : "Failed to update account");
                      setIsSavingAccount(false);
                      return;
                    }
                    if (update) {
                      try {
                        await update({ name: (res.data as any).name, email: (res.data as any).email } as any);
                      } catch {}
                    }
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setAccountStatusText("Saved");
                    setIsSavingAccount(false);
                  }}
                  disabled={isSavingAccount}
                  className="w-full px-6 py-4 bg-primary text-on-primary rounded-xl text-sm font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                  type="button"
                >
                  <Save className="h-4 w-4" />
                  {isSavingAccount ? "Saving…" : "Save Account"}
                </button>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Smartphone className="h-4 w-4 text-secondary" />
                    <div>
                      <p className="text-white font-bold text-sm">Phone</p>
                      <p className="text-on-surface-variant text-xs">Use international format like +233XXXXXXXXX.</p>
                    </div>
                  </div>
                </div>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="+233XXXXXXXXX"
                  type="tel"
                />

                {errorText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
                    <AlertCircle className="h-5 w-5 text-error mt-0.5" />
                    <p className="text-sm text-error font-semibold">{errorText}</p>
                  </div>
                ) : null}

                {statusText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
                    <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                    <p className="text-sm text-primary font-semibold">{statusText}</p>
                  </div>
                ) : null}

                <button
                  onClick={async () => {
                    setIsSaving(true);
                    setErrorText(null);
                    setStatusText(null);
                    const res = await updateProfileContact({
                      phone: phone.trim() || undefined,
                      deliveryAddress1: deliveryAddress1 || undefined,
                      deliveryAddress2: deliveryAddress2 || undefined,
                      deliveryCity: deliveryCity || undefined,
                      deliveryRegion: deliveryRegion || undefined,
                      deliveryLandmark: deliveryLandmark || undefined,
                      deliveryInstructions: deliveryInstructions || undefined,
                    });
                    if (!res.success) {
                      setErrorText(typeof res.error === "string" ? res.error : "Failed to save");
                      setIsSaving(false);
                      return;
                    }
                    setContact(res.data as any);
                    setPhone((res.data as any)?.phone || "");
                    setDeliveryAddress1((res.data as any)?.deliveryAddress1 || "");
                    setDeliveryAddress2((res.data as any)?.deliveryAddress2 || "");
                    setDeliveryCity((res.data as any)?.deliveryCity || "");
                    setDeliveryRegion((res.data as any)?.deliveryRegion || "");
                    setDeliveryLandmark((res.data as any)?.deliveryLandmark || "");
                    setDeliveryInstructions((res.data as any)?.deliveryInstructions || "");
                    setStatusText("Saved");
                    setIsSaving(false);
                  }}
                  disabled={isSaving}
                  className="w-full px-6 py-4 bg-primary text-on-primary rounded-xl text-sm font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                  type="button"
                >
                  <Save className="h-4 w-4" />
                  {isSaving ? "Saving…" : "Save Contact"}
                </button>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 grid grid-cols-1 gap-6">
            <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Orders Placed</p>
              <p className="text-3xl font-black text-primary">{overview ? String(overview.totalOrders) : "—"}</p>
            </div>
            <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Total Spent</p>
              <p className="text-3xl font-black text-secondary">{overview ? `₵${Number(overview.totalSpent).toLocaleString()}` : "—"}</p>
            </div>
            <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Active Reservations</p>
              <p className="text-3xl font-black text-primary">{overview ? String(overview.activeReservations) : "—"}</p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
            <h2 className="text-2xl font-bold text-white mb-6">Saved Addresses</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  value={deliveryAddress1}
                  onChange={(e) => setDeliveryAddress1(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Address line 1"
                  type="text"
                />
                <input
                  value={deliveryAddress2}
                  onChange={(e) => setDeliveryAddress2(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Address line 2 (optional)"
                  type="text"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="City"
                  type="text"
                />
                <input
                  value={deliveryRegion}
                  onChange={(e) => setDeliveryRegion(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Region"
                  type="text"
                />
              </div>
              <input
                value={deliveryLandmark}
                onChange={(e) => setDeliveryLandmark(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Nearest landmark (optional)"
                type="text"
              />
              <textarea
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 min-h-[110px]"
                placeholder="Delivery instructions (optional)"
              />
              <div className="flex items-start gap-3 text-xs text-on-surface-variant">
                <MapPin className="h-4 w-4 mt-0.5" />
                <p className="font-semibold">
                  Saved for checkout autofill. No ZIP/postal code required.
                </p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
            <h2 className="text-2xl font-bold text-white mb-6">Payment Methods</h2>
            <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-6 flex items-center gap-4">
              <CreditCard className="h-5 w-5 text-on-surface-variant" />
              <p className="text-on-surface-variant font-medium">Payment methods are managed during checkout.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
