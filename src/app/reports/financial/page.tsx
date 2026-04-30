"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  BarChart3, 
  PieChart, 
  Calendar, 
  Download, 
  ChevronRight, 
  ArrowUpRight, 
  ArrowDownRight,
  ShieldCheck,
  Zap
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getFinancialReport } from "@/app/actions/reports";

export default function FinancialReports() {
  const { systemName } = useConfig();
  const [report, setReport] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await getFinancialReport({ days: 30 });
      if (!mounted) return;
      if (!r.success) {
        setErrorText(typeof r.error === "string" ? r.error : "Failed to load");
        setReport(null);
        setIsLoading(false);
        return;
      }
      setReport((r as any).data);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const totals =
    report?.totals || {
      revenue: 0,
      orders: 0,
      avgOrder: 0,
      deliveryFees: 0,
      itemRevenue: 0,
      cogsEstimateGhs: 0,
      shippingAllocatedGhs: 0,
      grossProfitGhs: 0,
      netProfitGhs: 0,
      netMarginPct: 0,
    };
  const series = (report?.series || []) as Array<{ date: string; revenue: number; orders: number }>;
  const latest = (report?.latestOrders || []) as any[];
  const topBrands = (report?.topBrands || []) as Array<{ brand: string; units: number; revenue: number }>;

  const chartPoints = useMemo(() => series.slice(-14), [series]);
  const maxRevenue = useMemo(() => Math.max(1, ...chartPoints.map((p) => p.revenue)), [chartPoints]);
  const costParts = useMemo(() => {
    const items = Number(totals.itemRevenue || 0);
    const delivery = Number(totals.deliveryFees || 0);
    const other = Math.max(0, Number(totals.revenue || 0) - items - delivery);
    const denom = Math.max(1, items + delivery + other);
    return [
      { label: "Items", value: items, pct: Math.round((items / denom) * 100), color: "bg-primary" },
      { label: "Delivery Fees", value: delivery, pct: Math.round((delivery / denom) * 100), color: "bg-secondary" },
      { label: "Other", value: other, pct: Math.round((other / denom) * 100), color: "bg-white/20" },
    ];
  }, [totals.deliveryFees, totals.itemRevenue, totals.revenue]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar />
      
      <main className="lg:pl-72 pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto space-y-8 relative overflow-hidden">
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.05)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.05)_0px,_transparent_50%)] opacity-40" />
        </div>

        <div className="relative z-10 space-y-8">
          {/* Header */}
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="text-primary font-bold text-[10px] uppercase tracking-[0.2em] mb-2 block">Fiscal Operations</span>
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-4xl md:text-5xl font-black tracking-tight text-white font-headline"
              >
                Financial <span className="text-secondary">Intelligence</span>
              </motion.h1>
              <p className="text-on-surface-variant mt-2 text-lg font-light">Real-time profit orchestration and cost-of-landing analytics across global nodes.</p>
            </div>
            <div className="flex gap-3">
              <button className="px-6 py-3 bg-surface-container-high glass-card rounded-full text-sm font-bold uppercase tracking-widest border border-white/5 hover:bg-surface-bright transition-all flex items-center gap-2">
                <Calendar className="h-4 w-4 text-on-surface-variant" />
                Last 30 Days
              </button>
              <button
                onClick={() => window.print()}
                className="px-8 py-3 bg-primary text-on-primary font-bold rounded-full text-sm uppercase tracking-widest shadow-lg hover:shadow-primary/20 transition-all flex items-center gap-2"
                type="button"
              >
                <Download className="h-4 w-4" />
                Export PDF
              </button>
            </div>
          </header>

          {errorText ? (
            <div className="glass-card p-6 rounded-xl border border-error/30 bg-error/10">
              <p className="text-error font-bold">{errorText}</p>
            </div>
          ) : null}

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {[
              { label: "Total Revenue", value: `₵ ${Number(totals.revenue || 0).toLocaleString()}`, color: "primary" },
              { label: "Orders", value: `${Number(totals.orders || 0).toLocaleString()}`, color: "secondary" },
              { label: "Net Profit", value: `₵ ${Number((totals as any).netProfitGhs || 0).toLocaleString()}`, color: "primary" },
              { label: "Net Margin", value: `${Number((totals as any).netMarginPct || 0).toFixed(1)}%`, color: "white" },
              { label: "COGS (Est.)", value: `₵ ${Number((totals as any).cogsEstimateGhs || 0).toLocaleString()}`, color: "white" },
              { label: "Shipping (Alloc.)", value: `₵ ${Number((totals as any).shippingAllocatedGhs || 0).toLocaleString()}`, color: "white" },
            ].map((stat, i) => (
              <motion.div 
                key={stat.label}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1 }}
                className="glass-card p-6 rounded-xl border border-white/5 flex flex-col justify-between h-36 inner-glow group hover:bg-white/5 transition-all"
              >
                <div className="flex justify-between items-start">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">{stat.label}</p>
                  <div className="flex items-center gap-1 text-[10px] font-bold text-on-surface-variant">
                    {isLoading ? "Loading…" : " "}
                  </div>
                </div>
                <h3 className={`text-3xl font-black text-on-surface ${stat.color === 'primary' ? 'text-primary' : stat.color === 'secondary' ? 'text-secondary' : ''}`}>{stat.value}</h3>
              </motion.div>
            ))}
          </div>

          {/* Main Financial Charts Bento */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Revenue Stream (Large Area Chart) */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="lg:col-span-8 glass-card rounded-xl p-8 border border-white/5 relative overflow-hidden inner-glow"
            >
              <div className="flex justify-between items-start mb-10">
                <div>
                  <h3 className="text-xl font-bold text-white">Revenue Velocity</h3>
                  <p className="text-sm text-on-surface-variant">Daily transaction volume across Ghana retail hubs.</p>
                </div>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-primary" />
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">In-Store</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-secondary" />
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Online</span>
                  </div>
                </div>
              </div>
              
              <div className="h-64 w-full relative flex items-end gap-2 px-2">
                {chartPoints.map((p, i) => {
                  const h = Math.max(2, Math.round((p.revenue / maxRevenue) * 100));
                  return (
                  <motion.div 
                    key={p.date}
                    initial={{ height: 0 }}
                    animate={{ height: `${h}%` }}
                    transition={{ delay: i * 0.05, duration: 1 }}
                    className={`flex-1 rounded-t-lg transition-all hover:brightness-125 ${i % 3 === 0 ? "bg-gradient-to-t from-secondary/20 to-secondary" : "bg-gradient-to-t from-primary/20 to-primary"}`}
                  />
                )})}
              </div>
              <div className="flex justify-between mt-6 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest px-2">
                <span>{chartPoints[0]?.date || "—"}</span>
                <span>{chartPoints[Math.floor(chartPoints.length * 0.5)]?.date || "—"}</span>
                <span>{chartPoints[chartPoints.length - 1]?.date || "—"}</span>
              </div>
            </motion.div>

            {/* Cost Allocation (Pie Chart) */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-4 glass-card rounded-xl p-8 border border-white/5 flex flex-col inner-glow"
            >
              <h3 className="text-xl font-bold text-white mb-2">Cost Breakdown</h3>
              <p className="text-sm text-on-surface-variant mb-10">Asset landing vs Operational overhead.</p>
              
              <div className="flex-1 flex items-center justify-center relative py-10">
                <div className="w-48 h-48 rounded-full border-[16px] border-surface-container-highest relative">
                  <svg className="w-full h-full -rotate-90 overflow-visible" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" fill="transparent" r="42" stroke="#00F0FF" strokeDasharray="264" strokeDashoffset="66" strokeWidth="16" />
                    <circle cx="50" cy="50" fill="transparent" r="42" stroke="#d674ff" strokeDasharray="264" strokeDashoffset="200" strokeWidth="16" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase">Total OpEx</span>
                    <span className="text-2xl font-black text-white">74%</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 mt-8">
                {costParts.map((item) => (
                  <div key={item.label} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${item.color}`} />
                      <span className="text-xs font-medium text-on-surface-variant">{item.label}</span>
                    </div>
                    <span className="text-xs font-bold text-white">{item.pct}%</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          {/* Detailed Transaction Ledger */}
          <section className="glass-card rounded-xl border border-white/5 overflow-hidden inner-glow">
            <div className="p-8 border-b border-white/5 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white italic">Audit Ledger</h3>
              <div className="flex gap-2">
                <span className="px-3 py-1 bg-primary/10 text-primary text-[10px] font-black uppercase tracking-widest rounded-full border border-primary/20">Active Session</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant">
                    <th className="px-8 py-4">Transaction ID</th>
                    <th className="px-8 py-4">Asset / SKU</th>
                    <th className="px-8 py-4">Node</th>
                    <th className="px-8 py-4">Amount</th>
                    <th className="px-8 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(latest || []).slice(0, 12).map((o: any) => {
                    const asset = o.items?.[0]?.product?.name || o.id;
                    const node = o.deliveryName || o.deliveryType || "—";
                    const amount = `₵ ${Number(o.totalAmount || 0).toLocaleString()}`;
                    const settled = o.status === "PAID" || o.status === "DISPATCHED" || o.status === "DELIVERED";
                    return (
                    <tr key={o.id} className="hover:bg-white/5 transition-colors cursor-pointer group">
                      <td className="px-8 py-5 font-mono text-sm text-on-surface-variant group-hover:text-white transition-colors">{String(o.paymentId || o.id).slice(0, 14)}</td>
                      <td className="px-8 py-5 font-bold text-white">{asset}</td>
                      <td className="px-8 py-5 text-sm text-on-surface-variant">{node}</td>
                      <td className="px-8 py-5 font-black text-primary">{amount}</td>
                      <td className="px-8 py-5 text-right">
                        <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-white/5 border border-white/10 ${settled ? "text-primary" : "text-secondary"}`}>
                          {settled ? "Settled" : "Pending"}
                        </span>
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>
            <div className="p-6 text-center border-t border-white/5">
              <button className="text-xs font-bold text-on-surface-variant hover:text-white uppercase tracking-widest transition-colors">
                Top Brands: {topBrands.map((b) => b.brand).filter(Boolean).slice(0, 3).join(" • ") || "—"}
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
