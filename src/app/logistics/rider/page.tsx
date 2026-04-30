"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Truck, 
  MapPin, 
  CheckCircle2, 
  Smartphone, 
  Clock, 
  Navigation, 
  Scan, 
  MoreVertical, 
  Package, 
  ChevronRight,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { getRiderDeliveries, updateDeliveryStatus } from "@/app/actions/rider";
import { OrderStatus } from "@prisma/client";

export default function RiderPortal() {
  const { isSidebarMinimized } = useConfig();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [scanOrderId, setScanOrderId] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user?.id) {
      router.push("/auth/login");
      return;
    }
    let mounted = true;
    (async () => {
      const r = await getRiderDeliveries(session.user.id);
      if (!mounted) return;
      setDeliveries(r.success ? (r.data as any) : []);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [session?.user?.id, status, router]);

  const stats = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const delivered = deliveries.filter((d) => d.status === OrderStatus.DELIVERED);
    const deliveredToday = delivered.filter((d) => (d.updatedAt ? new Date(d.updatedAt) : new Date(0)) >= start);
    const active = deliveries.filter((d) => d.status === OrderStatus.DISPATCHED);
    return { deliveredTotal: delivered.length, deliveredToday: deliveredToday.length, active: active.length };
  }, [deliveries]);

  const nextDelivery = useMemo(() => deliveries.find((d) => d.status === OrderStatus.DISPATCHED) || null, [deliveries]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-32 px-6 md:px-10 max-w-[1800px] mx-auto space-y-8 relative overflow-hidden transition-all duration-500`}>
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.05)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.05)_0px,_transparent_50%)] opacity-40" />
        </div>

        <div className="relative z-10 space-y-8">
          {/* Performance Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { label: "Delivered Today", value: stats.deliveredToday.toString(), sub: "Today", icon: CheckCircle2 },
              { label: "Active Deliveries", value: stats.active.toString(), sub: "Dispatched", icon: Navigation },
              { label: "Delivered Total", value: stats.deliveredTotal.toString(), sub: "All time", icon: Package },
            ].map((stat, i) => (
              <motion.div 
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="glass-card p-8 rounded-xl border border-white/5 flex flex-col justify-between h-40 inner-glow group hover:bg-white/5 transition-all"
              >
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">{stat.label}</p>
                  <h3 className="text-4xl font-black text-white">{stat.value}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <stat.icon className="h-4 w-4 text-primary" />
                  <span className="text-xs font-bold text-on-surface-variant">{stat.sub}</span>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Map & List Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Map Section */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white tracking-tight">Active Delivery Route</h2>
                <div className="px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-widest animate-pulse">GPS Active</div>
              </div>
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative h-[500px] rounded-xl overflow-hidden glass-card border border-white/5 inner-glow shadow-2xl"
              >
                <img 
                  alt="Kumasi Map"
                  className="w-full h-full object-cover opacity-60 grayscale" 
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuD_suM0LCmNiV0AyO5SzTEQbsqbMs5cHGyG7pAdzAx6gz9anutREdgDwMPtfgr_-mrm0jjMLxjDzbF08fz7ATTLDUiyY9mnQm4wfkf9_bSed7eshmu4zjLRfBNzP22QyUNZf-GMToWzg5Md6fNWbgPmgojgKPwf0H_XS5mOGqGLBO3o8a6ipL-ZvpxdgAa5ivCu5BopDr_CJpTJc3HqtQEIJkEQYaCA4x05dS0UKDFosLDXzc8p3Vd59P6DmQ5BKK8PXsLaII2yZ60" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface/80 via-transparent to-transparent" />
                
                {/* Floating Map Elements */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                  <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(143,245,255,0.6)] border-4 border-surface">
                    <Truck className="text-on-primary h-6 w-6" />
                  </div>
                  <div className="mt-2 bg-surface/90 backdrop-blur-md px-3 py-1 rounded-lg border border-primary/30 text-[10px] font-black text-white">Rider: Kojo A.</div>
                </div>

                {/* Map Overlay UI */}
                <div className="absolute bottom-8 left-8 right-8 flex justify-between items-end">
                  <div className="bg-surface/80 backdrop-blur-xl p-6 rounded-xl border border-white/10 max-w-[240px] shadow-2xl">
                    <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest mb-1">Next Turn</p>
                    <p className="text-lg font-bold text-white leading-tight mb-1">{nextDelivery?.deliveryAddress || "No active route"}</p>
                    <p className="text-sm text-primary font-bold">{nextDelivery ? `Order #${String(nextDelivery.id).slice(0, 8).toUpperCase()}` : "—"}</p>
                  </div>
                  <button
                    className="bg-primary text-on-primary px-10 py-5 rounded-full font-black uppercase tracking-widest text-xs flex items-center gap-3 shadow-[0_10px_30px_rgba(0,240,255,0.3)] hover:scale-105 transition-transform active:scale-95"
                    onClick={() => setIsScanOpen(true)}
                    type="button"
                  >
                    <Scan className="h-5 w-5" />
                    Scan Identifier to Confirm
                  </button>
                </div>
              </motion.div>
            </div>

            {/* List Section */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white tracking-tight">Today&apos;s Deliveries</h2>
                <button className="text-primary text-xs font-black uppercase tracking-widest hover:underline">View History</button>
              </div>
              <div className="space-y-4">
                {isLoading ? (
                  <div className="p-6 rounded-xl border border-white/5 bg-surface-container-low inner-glow">
                    <p className="text-on-surface-variant font-bold">Loading deliveries…</p>
                  </div>
                ) : deliveries.length === 0 ? (
                  <div className="p-6 rounded-xl border border-white/5 bg-surface-container-low inner-glow">
                    <p className="text-on-surface-variant font-bold">No deliveries assigned.</p>
                  </div>
                ) : (
                  deliveries.map((d, i) => {
                    const product = d.products?.[0];
                    const done = d.status === OrderStatus.DELIVERED;
                    const meta =
                      d.status === OrderStatus.DISPATCHED
                        ? { icon: "bg-primary/10 text-primary", badge: "bg-primary/20 text-primary", state: "text-primary" }
                        : done
                          ? { icon: "bg-white/5 text-on-surface-variant", badge: "bg-white/10 text-white", state: "text-on-surface-variant" }
                          : { icon: "bg-secondary/10 text-secondary", badge: "bg-secondary/20 text-secondary", state: "text-secondary" };
                    return (
                  <motion.div 
                    key={i}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + i * 0.1 }}
                    className={`p-6 rounded-xl border border-white/5 flex items-center gap-5 group transition-all cursor-pointer ${done ? "bg-white/5 opacity-60" : "bg-surface-container-low hover:bg-surface-container-high shadow-premium inner-glow"}`}
                  >
                    <div className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${meta.icon}`}>
                      {done ? <CheckCircle2 className="h-6 w-6" /> : <Navigation className="h-6 w-6" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-bold text-white text-lg">{product?.name || "Order"}</h4>
                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded ${meta.badge}`}>{d.status}</span>
                      </div>
                      <p className="text-sm text-on-surface-variant mb-1">Deliver to: {d.deliveryAddress || "—"}</p>
                      <p className={`text-[10px] font-bold ${meta.state}`}>{done ? "COMPLETED" : "IN ROUTE"}</p>
                    </div>
                  </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* FAB (Mobile) */}
      <button onClick={() => setIsScanOpen(true)} type="button" className="lg:hidden fixed bottom-10 right-8 w-16 h-16 bg-primary text-on-primary rounded-full shadow-[0_15px_40px_rgba(0,240,255,0.4)] flex items-center justify-center z-50 hover:scale-110 active:scale-95 transition-all">
        <Scan className="h-8 w-8" />
      </button>

      <AnimatePresence>
        {isScanOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl"
            >
              <button
                onClick={() => setIsScanOpen(false)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors"
                type="button"
              >
                <X className="h-6 w-6" />
              </button>

              <h2 className="text-2xl font-black text-white mb-2">Confirm Delivery</h2>
              <p className="text-on-surface-variant text-sm mb-8">Enter the Order ID to mark it delivered.</p>

              <div className="space-y-5">
                <input
                  value={scanOrderId}
                  onChange={(e) => setScanOrderId(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Order ID"
                  type="text"
                />

                {scanError && <p className="text-xs font-bold text-error">{scanError}</p>}

                <button
                  disabled={isConfirming}
                  onClick={async () => {
                    if (!scanOrderId.trim()) return;
                    setIsConfirming(true);
                    setScanError(null);
                    const res = await updateDeliveryStatus({ orderId: scanOrderId.trim(), status: OrderStatus.DELIVERED, riderId: session?.user?.id });
                    if (!res.success) {
                      setScanError(typeof res.error === "string" ? res.error : "Failed to update");
                      setIsConfirming(false);
                      return;
                    }
                    setIsScanOpen(false);
                    setScanOrderId("");
                    await (async () => {
                      const r = await getRiderDeliveries(session!.user!.id as string);
                      setDeliveries(r.success ? (r.data as any) : []);
                    })();
                    setIsConfirming(false);
                  }}
                  className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                  type="button"
                >
                  {isConfirming ? "Saving…" : "Mark Delivered"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
