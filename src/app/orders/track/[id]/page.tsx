"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  Search, 
  Check, 
  Rocket, 
  MapPin, 
  Truck, 
  Handshake, 
  PlaneTakeoff, 
  Package, 
  BadgeCheck,
  Home, 
  Globe, 
  Info,
  ChevronRight,
  MessageCircle
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getOrderTracking } from "@/app/actions/orders";
import { OrderStatus } from "@prisma/client";

export default function OrderTracking() {
  const { systemName, isSidebarMinimized, storefrontFooterText } = useConfig();
  const params = useParams();
  const orderId = (params as any).id as string;
  const router = useRouter();
  const [queryId, setQueryId] = useState(orderId);
  const [order, setOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await getOrderTracking(orderId);
      if (!mounted) return;
      setOrder(r.success ? (r.data as any)?.order : null);
      setEvents(r.success ? ((r.data as any)?.events || []) : []);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [orderId]);

  const product = order?.products?.[0];

  const statusLabel = useMemo(() => {
    if (!order) return "Loading…";
    if (order.status === OrderStatus.PAID) return "Payment Confirmed";
    if (order.status === OrderStatus.DISPATCHED) return "Dispatched";
    if (order.status === OrderStatus.DELIVERED) return "Delivered";
    if (order.status === OrderStatus.CANCELLED) return "Cancelled";
    return "Pending";
  }, [order]);

  const stepState = useMemo(() => {
    const s: OrderStatus | null = order?.status ?? null;
    const hasHubEvent = (events || []).some((e) => {
      const t = String(e?.title || "").toLowerCase();
      const loc = String(e?.location || "").toLowerCase();
      return t.includes("hub") || loc.includes("hub") || loc.includes("kumasi");
    });
    return {
      confirmed: s === OrderStatus.PAID || s === OrderStatus.DISPATCHED || s === OrderStatus.DELIVERED,
      inTransit: s === OrderStatus.DISPATCHED,
      ghanaHub: hasHubEvent || s === OrderStatus.DELIVERED,
      dispatched: s === OrderStatus.DISPATCHED,
      delivered: s === OrderStatus.DELIVERED,
    };
  }, [order, events]);

  const etaLabel = useMemo(() => {
    const s: OrderStatus | null = order?.status ?? null;
    if (!s) return "—";
    if (s === OrderStatus.DELIVERED) return "Delivered";
    if (s === OrderStatus.CANCELLED) return "Cancelled";
    if (order?.deliveryTimeframe) return String(order.deliveryTimeframe);
    if (s === OrderStatus.DISPATCHED) return "In Transit";
    if (s === OrderStatus.PAID) return "Preparing";
    return "Processing";
  }, [order]);

  const progressWidth = useMemo(() => {
    if (stepState.delivered) return "100%";
    if (stepState.dispatched) return stepState.ghanaHub ? "85%" : "75%";
    if (stepState.ghanaHub) return "55%";
    if (stepState.confirmed) return "20%";
    return "0%";
  }, [stepState]);

  const timeline = useMemo(() => {
    return (events || []).map((item, i) => {
      const title = String(item?.title || "Update");
      const rawDesc = item?.desc;
      let desc = String(rawDesc || "");
      try {
        const j = typeof rawDesc === "string" ? JSON.parse(rawDesc) : null;
        if (j && typeof j === "object") {
          if (j.reason) desc = String(j.reason);
          if (j.itemsMissing && Array.isArray(j.itemsMissing)) desc = `Missing: ${j.itemsMissing.join(", ")}`;
        }
      } catch {}
      const time = item?.createdAt ? new Date(item.createdAt).toLocaleString() : "";
      const active = i === 0;
      const icon =
        title.toLowerCase().includes("payment") ? BadgeCheck : title.toLowerCase().includes("dispatch") || title.toLowerCase().includes("deliver") ? Truck : Package;
      return { key: item.id || `${title}-${i}`, title, desc: desc || "—", time, active, icon };
    });
  }, [events]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-12 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="max-w-4xl mx-auto w-full flex flex-col items-center gap-12 relative">
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_#0e0e0e_0%,_transparent_50%),radial-gradient(at_100%_0%,_#390050_0%,_transparent_50%),radial-gradient(at_100%_100%,_#003f43_0%,_transparent_50%),radial-gradient(at_0%_100%,_#0e0e0e_0%,_transparent_50%)] opacity-40" />
        </div>

        <div className="relative z-10 w-full flex flex-col items-center gap-12">
          {/* Hero Header */}
          <div className="text-center space-y-4">
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-6xl font-bold tracking-tight text-white"
            >
              Track Your <span className="text-primary">Order</span>
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-on-surface-variant text-lg max-w-lg mx-auto"
            >
              Enter your Order ID to see the latest status updates.
            </motion.p>
          </div>

          {/* Search Section */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="w-full max-w-2xl glass-card rounded-xl p-2 flex items-center shadow-2xl inner-glow"
          >
            <div className="flex-1 px-4 flex items-center gap-3">
              <Search className="text-primary h-5 w-5" />
              <input 
                className="bg-transparent border-none focus:ring-0 text-white w-full font-medium placeholder:text-on-surface-variant/50 outline-none" 
                  placeholder="e.g. ORDER-ID" 
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
              />
            </div>
            <button
              onClick={() => {
                const next = queryId.trim();
                if (!next) return;
                router.push(`/orders/track/${encodeURIComponent(next)}`);
              }}
              className="bg-primary text-on-primary px-8 py-3 rounded-full font-bold hover:brightness-110 transition-all shadow-lg shadow-primary/20"
              type="button"
            >
              Track Order
            </button>
          </motion.div>

          {/* Order Summary Card */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="w-full glass-card rounded-xl overflow-hidden shadow-2xl flex flex-col md:flex-row border-t border-white/10 inner-glow"
          >
            <div className="p-8 md:w-2/3 border-r border-white/5">
              <div className="flex justify-between items-start mb-10">
                <div>
                  <div className="text-xs font-bold text-primary tracking-widest uppercase mb-1">Current Status</div>
                  <h2 className="text-2xl font-semibold text-white">{statusLabel}</h2>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-on-surface-variant tracking-widest uppercase mb-1">ETA Delivery</div>
                  <div className="text-xl font-medium text-secondary">{etaLabel}</div>
                </div>
              </div>

              {/* Progress Stepper */}
              <div className="relative py-4">
                <div className="absolute top-1/2 left-0 w-full h-[2px] bg-white/10 -translate-y-1/2" />
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: progressWidth }}
                  transition={{ duration: 1, delay: 0.5 }}
                  className="absolute top-1/2 left-0 h-[2px] bg-primary -translate-y-1/2" 
                />
                <div className="relative flex justify-between items-center w-full">
                  {[
                    { label: "Confirmed", icon: Check, active: stepState.confirmed },
                    { label: "In Transit", icon: Rocket, active: stepState.inTransit },
                    { label: "Ghana Hub", icon: MapPin, active: stepState.ghanaHub },
                    { label: "Dispatched", icon: Truck, active: stepState.dispatched },
                    { label: "Delivered", icon: Handshake, active: stepState.delivered }
                  ].map((step, i) => (
                    <div key={step.label} className="flex flex-col items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 z-10 ${
                        step.active 
                          ? "bg-primary text-on-primary shadow-lg shadow-primary/40 ring-4 ring-primary/20" 
                          : "bg-surface-container-highest border border-white/10 text-on-surface-variant"
                      }`}>
                        <step.icon className="h-4 w-4" />
                      </div>
                      <span className={`text-[10px] font-bold uppercase tracking-tighter ${step.active ? "text-on-surface" : "text-on-surface-variant"}`}>
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-surface-container-high/50 p-8 md:w-1/3 flex flex-col justify-center gap-6">
              <div>
                <div className="text-[10px] font-bold text-on-surface-variant tracking-widest uppercase mb-1">Order ID</div>
                <div className="text-white font-medium font-mono">{orderId}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-on-surface-variant tracking-widest uppercase mb-1">Device ID</div>
                <div className="text-white font-medium font-mono">{product?.identifier || "—"}</div>
              </div>
              <Link
                href="/notifications"
                className="w-full flex items-center justify-center gap-2 bg-primary text-on-primary py-3 rounded-full font-bold hover:scale-[1.02] transition-transform shadow-lg shadow-primary/20"
              >
                <MessageCircle className="h-5 w-5" />
                Need Help?
              </Link>
            </div>
          </motion.div>

          {/* Status Feed */}
          <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 flex flex-col gap-6">
              <h3 className="text-xl font-semibold px-2 text-white">Shipment Timeline</h3>
              <div className="flex flex-col gap-4">
                {timeline.map((item, i) => {
                  const Icon = item.icon;
                  return (
                  <motion.div 
                    key={item.key}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + i * 0.1 }}
                    className={`glass-card p-6 rounded-lg flex gap-6 items-start inner-glow ${item.active ? "" : "opacity-60"}`}
                  >
                    <div className={`w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center ${item.active ? "bg-primary/10 text-primary" : "bg-white/5 text-on-surface-variant"}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <h4 className="font-bold text-white">{item.title}</h4>
                        <span className="text-xs text-on-surface-variant font-medium">{item.time}</span>
                      </div>
                      <p className="text-on-surface-variant text-sm leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                )})}
                {!events.length && !isLoading && (
                  <div className="glass-card p-6 rounded-lg inner-glow">
                    <p className="text-on-surface-variant text-sm font-medium">No tracking events yet.</p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-6">
              <h3 className="text-xl font-semibold px-2 text-white">Delivery Details</h3>
              <div className="glass-card p-8 rounded-2xl space-y-6 inner-glow border border-white/5">
                <div>
                  <div className="text-[10px] font-bold text-on-surface-variant tracking-widest uppercase mb-2">Method</div>
                  <div className="flex items-start gap-3">
                    <Truck className="text-primary h-5 w-5" />
                    <p className="text-sm text-white font-medium leading-relaxed">
                      {order?.deliveryName || (order?.deliveryType === "PICKUP" ? "Store Pickup" : "Delivery")}
                      {order?.deliveryTimeframe ? (
                        <span className="text-on-surface-variant"> • {order.deliveryTimeframe}</span>
                      ) : null}
                    </p>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-on-surface-variant tracking-widest uppercase mb-2">Destination</div>
                  <div className="flex items-start gap-3">
                    <Home className="text-secondary h-5 w-5" />
                    <p className="text-sm text-white font-medium leading-relaxed">
                      {order?.deliveryType === "PICKUP" ? "Kumasi Hub" : order?.deliveryAddress || "—"}
                    </p>
                  </div>
                </div>
                <div className="pt-4 border-t border-white/5">
                  <div className="text-[10px] font-bold text-on-surface-variant tracking-widest uppercase mb-2">Order Info</div>
                  <div className="flex items-center gap-3">
                    <Globe className="text-primary h-5 w-5" />
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm text-white font-black truncate">Order ID: {order?.id}</p>
                      <p className="text-xs text-on-surface-variant font-bold truncate">Payment Ref: {order?.paymentId || "—"}</p>
                    </div>
                  </div>
                </div>
                <div className="pt-4 border-t border-white/5">
                  <div className="text-[10px] font-bold text-on-surface-variant tracking-widest uppercase mb-4">Package Contents</div>
                  <div className="space-y-3">
                    {(order?.products || []).map((p: any) => (
                    <div key={p.id} className="bg-surface-container-highest/40 rounded-lg p-4 flex items-center gap-4 border border-white/10">
                        <div className="w-10 h-10 rounded bg-surface-container-highest flex items-center justify-center overflow-hidden">
                          {p.image ? <img src={p.image} alt="Product" className="w-full h-full object-cover" /> : null}
                        </div>
                        <div className="min-w-0">
                        <div className="text-sm font-black text-white truncate">{p.name}</div>
                        <div className="text-xs text-on-surface-variant font-bold truncate">{p.specs}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="bg-primary/5 border border-primary/20 p-6 rounded-lg inner-glow"
              >
                <h4 className="text-sm font-bold text-primary mb-2 flex items-center gap-2">
                  <Info className="h-4 w-4" />
                  Tip
                </h4>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  If you have questions about this delivery, open Notifications to contact support.
                </p>
              </motion.div>
            </div>
          </div>
        </div>
        </div>
      </main>

      <footer className="mt-20 py-12 border-t border-white/5 text-center relative">
        <p className="text-on-surface-variant text-xs">{storefrontFooterText || `© 2024 ${systemName} Ghana.`}</p>
        <p className="text-on-surface-variant text-[10px] tracking-widest uppercase mt-3">
          Powered by {systemName} • Secured Global Supply Chain
        </p>
      </footer>
    </div>
  );
}
