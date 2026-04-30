"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  Globe, 
  Activity, 
  Users, 
  BarChart3, 
  PieChart, 
  TrendingUp, 
  MapPin, 
  Calendar,
  Zap,
  CheckCircle2,
  ArrowUpRight,
  TrendingDown
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getInsightsReport } from "@/app/actions/reports";

export default function HistoricalAnalytics() {
  const { systemName } = useConfig();
  const [report, setReport] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await getInsightsReport({ months: 12 });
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

  const monthlySeries = (report?.monthlySeries || []) as Array<{ month: string; revenue: number; orders: number }>;
  const topBrands = (report?.topBrands || []) as Array<{ brand: string; units: number; revenue: number }>;
  const deliveryMix = (report?.deliveryMix || []) as Array<{ name: string; count: number }>;

  const totals = useMemo(() => {
    const revenue = monthlySeries.reduce((s, m) => s + Number(m.revenue || 0), 0);
    const orders = monthlySeries.reduce((s, m) => s + Number(m.orders || 0), 0);
    return { revenue, orders };
  }, [monthlySeries]);

  const maxMonthOrders = useMemo(() => Math.max(1, ...monthlySeries.map((m) => m.orders)), [monthlySeries]);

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
          <header className="mb-12">
            <h2 className="text-4xl md:text-5xl font-black tracking-tighter text-white font-headline">Historical <span className="text-primary italic">Insights</span></h2>
            <p className="text-on-surface-variant mt-2 text-lg max-w-2xl font-light">Long-term growth trajectory and global market penetration analytics for {systemName}.</p>
          </header>

          {errorText ? (
            <div className="glass-card p-6 rounded-xl border border-error/30 bg-error/10">
              <p className="text-error font-bold">{errorText}</p>
            </div>
          ) : null}

          {/* Global Stats Grid */}
          <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { label: "Revenue (12m)", value: `₵ ${totals.revenue.toLocaleString()}`, icon: BarChart3, tone: "primary", sub: isLoading ? "Loading…" : "Paid orders only" },
              { label: "Orders (12m)", value: `${totals.orders.toLocaleString()}`, icon: Activity, tone: "secondary", sub: "Paid / dispatched / delivered" },
              { label: "Top Brand", value: topBrands[0]?.brand || "—", icon: Users, tone: "primary", sub: topBrands[0] ? `₵ ${Number(topBrands[0].revenue || 0).toLocaleString()}` : "—" },
              { label: "Top Delivery", value: deliveryMix[0]?.name || "—", icon: MapPin, tone: "secondary", sub: deliveryMix[0] ? `${deliveryMix[0].count} orders` : "—" }
            ].map((stat, i) => (
              <motion.div 
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="glass-card p-6 rounded-xl border border-white/5 flex flex-col justify-between h-44 inner-glow group hover:bg-white/5 transition-all shadow-premium"
              >
                <div className="flex justify-between items-start">
                  <stat.icon className={`h-8 w-8 ${stat.tone === "primary" ? "text-primary" : "text-secondary"}`} />
                  <span className={`${stat.tone === "primary" ? "text-primary bg-primary/10 border-primary/20" : "text-secondary bg-secondary/10 border-secondary/20"} text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border`}>Live</span>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">{stat.label}</p>
                  <h3 className="text-2xl font-black text-white">{stat.value}</h3>
                  <p className="text-xs text-on-surface-variant mt-1">{stat.sub}</p>
                </div>
              </motion.div>
            ))}
          </section>

          {/* Comparative YoY Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="lg:col-span-8 glass-card rounded-xl p-8 border border-white/5 relative overflow-hidden inner-glow"
            >
              <div className="flex justify-between items-start mb-12">
                <div>
                  <h4 className="text-xl font-bold text-white">Profit Growth Velocity</h4>
                  <p className="text-sm text-on-surface-variant">Comparative YoY performance (2020 - 2024)</p>
                </div>
                <div className="flex gap-6">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-primary shadow-[0_0_10px_#8ff5ff]" />
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Gross Profit</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-secondary shadow-[0_0_10px_#d674ff]" />
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Net Revenue</span>
                  </div>
                </div>
              </div>

              <div className="h-64 w-full relative mt-10">
                  <div className="h-64 w-full flex items-end gap-2">
                    {monthlySeries.slice(-12).map((m) => (
                      <div key={m.month} className="flex-1 flex flex-col items-center gap-3">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${Math.max(4, Math.round((m.revenue / Math.max(1, ...monthlySeries.map((x) => x.revenue))) * 100))}%` }}
                          transition={{ duration: 1 }}
                          className="w-full rounded-t-2xl bg-gradient-to-t from-primary/20 to-primary shadow-[0_0_18px_rgba(0,240,255,0.15)]"
                        />
                        <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">{m.month.slice(5)}</span>
                      </div>
                    ))}
                  </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-4 glass-card rounded-xl p-8 border border-white/5 flex flex-col inner-glow"
            >
              <h4 className="text-xl font-bold text-white mb-1">Brand Dominance</h4>
              <p className="text-sm text-on-surface-variant mb-10">Top brands by revenue (last 12 months)</p>
              
              <div className="flex-1 flex items-end justify-between gap-4 pb-4">
                {topBrands.slice(0, 3).map((b, idx) => {
                  const max = Math.max(1, ...topBrands.slice(0, 3).map((x) => x.revenue));
                  const h = `${Math.max(10, Math.round((b.revenue / max) * 100))}%`;
                  const color = idx === 0 ? "bg-primary" : idx === 1 ? "bg-secondary" : "bg-white/20";
                  return (
                    <div key={b.brand} className="flex flex-col items-center flex-1">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: h }}
                        transition={{ duration: 1 }}
                        className={`w-full ${color} rounded-t-full relative shadow-lg`}
                      />
                      <span className="mt-4 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">{b.brand}</span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* Seasonal Heatmap Section */}
          <section className="glass-card rounded-xl p-8 border border-white/5 inner-glow">
            <div className="flex justify-between items-end mb-10">
              <div>
                <h4 className="text-xl font-bold text-white">Seasonal Sales Density</h4>
                <p className="text-sm text-on-surface-variant">Historical purchase intensity mapped by month and cycle.</p>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                <span>Quiet</span>
                <div className="flex gap-1">
                  {[0.1, 0.3, 0.5, 0.8, 1].map((o, i) => (
                    <div key={i} className="w-3 h-3 rounded-sm bg-primary" style={{ opacity: o }} />
                  ))}
                </div>
                <span>Peak</span>
              </div>
            </div>
            
            <div className="grid grid-cols-12 gap-2">
              {monthlySeries.slice(-12).map((m) => (
                <div key={m.month} className="flex flex-col gap-2">
                  <span className="text-[9px] font-bold text-on-surface-variant text-center mb-2">{m.month.slice(5)}</span>
                  {[...Array(7)].map((_, i) => (
                    <div
                      key={i}
                      className="h-6 rounded-sm bg-primary hover:brightness-150 transition-all"
                      style={{ opacity: Math.min(1, Math.max(0.12, (m.orders / maxMonthOrders) * (0.4 + i * 0.08))) }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
