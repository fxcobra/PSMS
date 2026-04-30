"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { motion } from "framer-motion";
import { Package, Receipt, TrendingUp, Users, Undo2, Smartphone } from "lucide-react";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import { getDashboardOverview } from "@/app/actions/dashboard";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export default function Dashboard() {
  const { isSidebarMinimized } = useConfig();
  const { data: session } = useSession();
  const router = useRouter();
  const isManager = (session?.user as any)?.role === "MANAGER";
  const policyPrefixes = Array.isArray((session?.user as any)?.policy?.allowedPrefixes)
    ? (((session?.user as any).policy.allowedPrefixes as any[]) || []).map((x) => String(x))
    : [];
  const policyNav = Array.isArray((session?.user as any)?.policy?.allowedNavHrefs)
    ? (((session?.user as any).policy.allowedNavHrefs as any[]) || []).map((x) => String(x))
    : [];
  const canSee = (prefix: string) => (policyPrefixes.length ? startsWithAny(prefix, policyPrefixes) : true);
  const canSeeChina = isManager && canSee("/inventory");
  const canSeeRma = canSee("/logistics/rma");
  const canNavTo = (href: string) => {
    if (!href) return false;
    if (!policyNav.length) return true;
    if (policyNav.includes(href)) return true;
    return policyNav.some((h) => href === h || href.startsWith(h + "/"));
  };
  const go = (href: string) => {
    if (!canNavTo(href)) return;
    router.push(href);
  };

  const [overview, setOverview] = useState<any>(null);
  const [stats, setStats] = useState([
    { label: "Total Units in China", value: "—", icon: Package, color: "text-primary" },
    { label: "Pre-ordered Units", value: "—", icon: Receipt, color: "text-secondary" },
    { label: "Available in Ghana", value: "—", icon: InventoryIcon, color: "text-primary" },
  ]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await getDashboardOverview();
      if (!mounted) return;
      if (!res.success) return;
      setOverview(res.data);
      const next: any[] = [];
      if (canSeeChina) next.push({ label: "Units in China", value: res.data.inventory.inChinaQty.toLocaleString(), icon: Package, color: "text-primary", href: "/inventory/inflow" });
      next.push({ label: "In Transit Units", value: res.data.inventory.inTransitQty.toLocaleString(), icon: Receipt, color: "text-secondary", href: "/batches" });
      next.push({ label: "Available in Ghana", value: res.data.inventory.inGhanaQty.toLocaleString(), icon: InventoryIcon, color: "text-primary", href: "/agent/inventory" });
      if (canSeeRma) next.push({ label: "Returns (RMA)", value: res.data.inventory.rmaQty.toLocaleString(), icon: Undo2, color: "text-error", href: "/logistics/rma" });
      if (!isManager) next.push({ label: "Paid Revenue", value: `₵ ${Number(res.data.orders.revenuePaid || 0).toLocaleString()}`, icon: TrendingUp, color: "text-primary", href: "/reports/financial" });
      setStats(next.slice(0, 4));
    })();
    return () => {
      mounted = false;
    };
  }, [isManager, canSeeChina, canSeeRma]);

  const invChart = useMemo(() => {
    const a = overview?.series?.inventoryAddedLast7d || [];
    const max = Math.max(1, ...a.map((x: any) => Number(x.value) || 0));
    return a.map((x: any) => ({
      day: x.day,
      heightPct: Math.max(6, Math.round(((Number(x.value) || 0) / max) * 100)),
      value: Number(x.value) || 0,
    }));
  }, [overview]);

  const paidChart = useMemo(() => {
    const a = overview?.series?.paidOrdersLast7d || [];
    const max = Math.max(1, ...a.map((x: any) => Number(x.value) || 0));
    return a.map((x: any) => ({
      day: x.day,
      heightPct: Math.max(6, Math.round(((Number(x.value) || 0) / max) * 100)),
      value: Number(x.value) || 0,
    }));
  }, [overview]);

  const returnsChart = useMemo(() => {
    const a = overview?.series?.returnsLast7d || null;
    if (!Array.isArray(a)) return null;
    const max = Math.max(1, ...a.map((x: any) => Number(x.qty) || 0));
    return a.map((x: any) => ({
      day: x.day,
      heightPct: Math.max(6, Math.round(((Number(x.qty) || 0) / max) * 100)),
      qty: Number(x.qty) || 0,
      count: Number(x.count) || 0,
    }));
  }, [overview]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`pt-28 pb-12 px-4 transition-all duration-500 ${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} lg:pr-8`}>
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-[1800px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-min"
        >
          {/* Global Profit Report */}
          <section className="md:col-span-8 glass-card rounded-xl p-8 premium-shadow inner-glow overflow-hidden relative">
            <div className="relative z-10">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-2xl font-semibold text-on-surface">Operational Overview</h3>
                  <p className="text-on-surface-variant text-sm mt-1">Inventory added (last 7 days) and high-level sales totals</p>
                </div>
                <div className="flex gap-2">
                  <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider">Live</span>
                </div>
              </div>
              
              <div className="h-64 w-full relative flex items-end gap-1">
                {invChart.length ? invChart.map((bar: any, i: number) => (
                  <motion.div
                    key={i}
                    initial={{ height: 0 }}
                    animate={{ height: `${bar.heightPct}%` }}
                    transition={{ delay: i * 0.1, duration: 0.8, ease: "easeOut" }}
                    className={`flex-1 rounded-t-lg transition-all hover:brightness-125 ${
                      i % 3 === 0 ? "bg-gradient-to-t from-secondary/20 to-secondary" : "bg-gradient-to-t from-primary/20 to-primary"
                    }`}
                    title={`${bar.day}: ${bar.value}`}
                  />
                )) : (
                  <div className="text-on-surface-variant font-bold">Loading…</div>
                )}
              </div>
              
              <div className="grid grid-cols-3 mt-8 pt-8 border-t border-white/5">
                {canSeeChina ? (
                  <div>
                    <p className="text-xs text-on-surface-variant mb-1">Inventory Value (China)</p>
                    <p className="text-xl font-bold text-on-surface">₵ {Number(overview?.inventory?.inChinaValue || 0).toLocaleString()}</p>
                  </div>
                ) : null}
                <div>
                  <p className="text-xs text-on-surface-variant mb-1">Inventory Value (Ghana)</p>
                  <p className="text-xl font-bold text-secondary">₵ {Number(overview?.inventory?.inGhanaValue || 0).toLocaleString()}</p>
                </div>
                <button
                  type="button"
                  onClick={() => go("/reports/financial")}
                  className={`text-left ${canNavTo("/reports/financial") ? "cursor-pointer" : ""}`}
                  disabled={!canNavTo("/reports/financial")}
                >
                  <p className="text-xs text-on-surface-variant mb-1">Paid Revenue</p>
                  <p className="text-xl font-bold text-primary">₵ {Number(overview?.orders?.revenuePaid || 0).toLocaleString()}</p>
                </button>
              </div>
            </div>
            <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/10 blur-[100px] rounded-full" />
          </section>

          {/* Quick Stats */}
          <div className="md:col-span-4 flex flex-col gap-6">
            {stats.map((stat, i) => (
              <motion.button
                key={stat.label}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.1 }}
                onClick={() => (typeof (stat as any).href === "string" ? go(String((stat as any).href)) : null)}
                disabled={typeof (stat as any).href === "string" ? !canNavTo(String((stat as any).href)) : true}
                className={`glass-card rounded-xl p-6 inner-glow flex items-center justify-between group hover:scale-[1.02] transition-transform ${
                  typeof (stat as any).href === "string" && canNavTo(String((stat as any).href)) ? "cursor-pointer" : "cursor-default"
                }`}
                type="button"
              >
                <div>
                  <p className="text-xs text-on-surface-variant font-bold uppercase tracking-tighter">{stat.label}</p>
                  <h4 className={`text-3xl font-bold mt-1 ${stat.color}`}>{stat.value}</h4>
                </div>
                <div className={`w-12 h-12 rounded-2xl bg-surface-container-high flex items-center justify-center ${stat.color} group-hover:bg-primary group-hover:text-on-primary transition-colors`}>
                  <stat.icon className="h-6 w-6" />
                </div>
              </motion.button>
            ))}
          </div>

          <section className="md:col-span-4 glass-card rounded-xl p-6 inner-glow">
            <p className="text-xs text-on-surface-variant font-black uppercase tracking-widest">Orders Pipeline</p>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => go("/reports/orders")}
                disabled={!canNavTo("/reports/orders")}
                className={`rounded-xl bg-surface-container-highest/30 border border-white/10 p-4 text-left ${
                  canNavTo("/reports/orders") ? "cursor-pointer hover:bg-white/5 transition-colors" : ""
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Pending</p>
                <p className="text-2xl font-black text-on-surface mt-1">{Number(overview?.orders?.pending || 0).toLocaleString()}</p>
              </button>
              <button
                type="button"
                onClick={() => go("/reports/orders")}
                disabled={!canNavTo("/reports/orders")}
                className={`rounded-xl bg-surface-container-highest/30 border border-white/10 p-4 text-left ${
                  canNavTo("/reports/orders") ? "cursor-pointer hover:bg-white/5 transition-colors" : ""
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Paid</p>
                <p className="text-2xl font-black text-primary mt-1">{Number(overview?.orders?.paid || 0).toLocaleString()}</p>
              </button>
              <button
                type="button"
                onClick={() => go("/reports/orders")}
                disabled={!canNavTo("/reports/orders")}
                className={`rounded-xl bg-surface-container-highest/30 border border-white/10 p-4 text-left ${
                  canNavTo("/reports/orders") ? "cursor-pointer hover:bg-white/5 transition-colors" : ""
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Dispatched</p>
                <p className="text-2xl font-black text-secondary mt-1">{Number(overview?.orders?.dispatched || 0).toLocaleString()}</p>
              </button>
              <button
                type="button"
                onClick={() => go("/reports/orders")}
                disabled={!canNavTo("/reports/orders")}
                className={`rounded-xl bg-surface-container-highest/30 border border-white/10 p-4 text-left ${
                  canNavTo("/reports/orders") ? "cursor-pointer hover:bg-white/5 transition-colors" : ""
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Delivered</p>
                <p className="text-2xl font-black text-on-surface mt-1">{Number(overview?.orders?.delivered || 0).toLocaleString()}</p>
              </button>
            </div>
          </section>

          <section
            className={`md:col-span-4 glass-card rounded-xl p-6 inner-glow ${canNavTo("/reports/orders") ? "cursor-pointer" : ""}`}
            onClick={() => go("/reports/orders")}
          >
            <p className="text-xs text-on-surface-variant font-black uppercase tracking-widest">Paid Orders (7 Days)</p>
            <div className="mt-5 h-36 flex items-end gap-1">
              {paidChart.length ? (
                paidChart.map((bar: any, i: number) => (
                  <motion.div
                    key={i}
                    initial={{ height: 0 }}
                    animate={{ height: `${bar.heightPct}%` }}
                    transition={{ delay: i * 0.04, duration: 0.6, ease: "easeOut" }}
                    className="flex-1 rounded-t-lg bg-gradient-to-t from-primary/20 to-primary"
                    title={`${bar.day}: ${bar.value}`}
                  />
                ))
              ) : (
                <div className="text-on-surface-variant font-bold">Loading…</div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Total</p>
              <p className="text-sm font-black text-primary">
                {paidChart.reduce((sum: number, x: any) => sum + (Number(x.value) || 0), 0).toLocaleString()}
              </p>
            </div>
          </section>

          {returnsChart ? (
            <section
              className={`md:col-span-4 glass-card rounded-xl p-6 inner-glow ${canNavTo("/logistics/rma") ? "cursor-pointer" : ""}`}
              onClick={() => go("/logistics/rma")}
            >
              <p className="text-xs text-on-surface-variant font-black uppercase tracking-widest">Returns (7 Days)</p>
              <div className="mt-5 h-36 flex items-end gap-1">
                {returnsChart.map((bar: any, i: number) => (
                  <motion.div
                    key={i}
                    initial={{ height: 0 }}
                    animate={{ height: `${bar.heightPct}%` }}
                    transition={{ delay: i * 0.04, duration: 0.6, ease: "easeOut" }}
                    className="flex-1 rounded-t-lg bg-gradient-to-t from-error/20 to-error"
                    title={`${bar.day}: qty ${bar.qty} (${bar.count} returns)`}
                  />
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Total Qty</p>
                <p className="text-sm font-black text-error">
                  {returnsChart.reduce((sum: number, x: any) => sum + (Number(x.qty) || 0), 0).toLocaleString()}
                </p>
              </div>
            </section>
          ) : null}

          {overview?.widgets?.financialLast30d ? (
            <section
              className={`md:col-span-4 glass-card rounded-xl p-6 inner-glow ${canNavTo("/reports/financial") ? "cursor-pointer" : ""}`}
              onClick={() => go("/reports/financial")}
            >
              <p className="text-xs text-on-surface-variant font-black uppercase tracking-widest">Financial Snapshot (30 Days)</p>
              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Paid Orders</p>
                  <p className="text-sm font-black text-on-surface">{Number(overview.widgets.financialLast30d.paidOrders || 0).toLocaleString()}</p>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Revenue</p>
                  <p className="text-sm font-black text-primary">₵ {Number(overview.widgets.financialLast30d.revenue || 0).toLocaleString()}</p>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Avg Order</p>
                  <p className="text-sm font-black text-secondary">₵ {Number(overview.widgets.financialLast30d.avgOrderValue || 0).toLocaleString()}</p>
                </div>
              </div>
            </section>
          ) : null}

          <section className="md:col-span-4 glass-card rounded-xl p-6 inner-glow">
            <p className="text-xs text-on-surface-variant font-black uppercase tracking-widest">Signals</p>
            <div className="mt-5 grid grid-cols-1 gap-4">
              {overview?.widgets?.preorderShowcaseActiveCount != null ? (
                <button
                  type="button"
                  onClick={() => go("/admin/preorder-showcase")}
                  disabled={!canNavTo("/admin/preorder-showcase")}
                  className={`rounded-xl bg-surface-container-highest/30 border border-white/10 p-4 flex items-center justify-between text-left ${
                    canNavTo("/admin/preorder-showcase") ? "cursor-pointer hover:bg-white/5 transition-colors" : ""
                  }`}
                >
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Preorder Showcase</p>
                    <p className="text-lg font-black text-on-surface mt-1">{Number(overview.widgets.preorderShowcaseActiveCount || 0).toLocaleString()} active</p>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-surface-container-high flex items-center justify-center text-secondary">
                    <Smartphone className="h-5 w-5" />
                  </div>
                </button>
              ) : null}
              {overview?.widgets?.customersNewLast30d != null ? (
                <button
                  type="button"
                  onClick={() => go("/admin/customers")}
                  disabled={!canNavTo("/admin/customers")}
                  className={`rounded-xl bg-surface-container-highest/30 border border-white/10 p-4 flex items-center justify-between text-left ${
                    canNavTo("/admin/customers") ? "cursor-pointer hover:bg-white/5 transition-colors" : ""
                  }`}
                >
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">New Customers (30d)</p>
                    <p className="text-lg font-black text-on-surface mt-1">{Number(overview.widgets.customersNewLast30d || 0).toLocaleString()}</p>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-surface-container-high flex items-center justify-center text-primary">
                    <Users className="h-5 w-5" />
                  </div>
                </button>
              ) : null}
              {overview?.widgets?.preorderShowcaseActiveCount == null && overview?.widgets?.customersNewLast30d == null ? (
                <div className="text-on-surface-variant text-sm font-bold">No extra signals enabled for your role policy.</div>
              ) : null}
            </div>
          </section>
        </motion.div>
      </main>
    </div>
  );
}

function InventoryIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M20 7H4" />
      <path d="M20 13H4" />
      <path d="M20 19H4" />
      <rect width="8" height="4" x="4" y="2" rx="1" />
      <rect width="8" height="4" x="12" y="8" rx="1" />
      <rect width="8" height="4" x="4" y="14" rx="1" />
    </svg>
  );
}
