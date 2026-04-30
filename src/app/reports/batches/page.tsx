"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getBatchesReport } from "@/app/actions/reports";

export default function BatchesReportPage() {
  const { isSidebarMinimized } = useConfig();
  const [report, setReport] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await getBatchesReport({ take: 50 });
      if (!mounted) return;
      if (!r.success) {
        setErrorText(typeof r.error === "string" ? r.error : "Failed to load");
        setReport(null);
        setIsLoading(false);
        return;
      }
      setReport(r.data);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const rows = useMemo(() => ((report?.rows || []) as any[]), [report]);
  const shippingTotal = Number(report?.shippingTotal || 0);
  const totalQty = useMemo(() => rows.reduce((s, r) => s + Number(r.totalQty || 0), 0), [rows]);

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-12 px-6 lg:pr-8 transition-all duration-500`}>
        <div className="max-w-[1600px] mx-auto space-y-8">
          <header>
            <h1 className="text-4xl font-black text-white tracking-tight">Batches Report</h1>
            <p className="text-on-surface-variant mt-2 text-lg font-light">Shipping cost, movement, and retail value by batch.</p>
          </header>

          {errorText ? (
            <div className="glass-card p-6 rounded-xl border border-error/30 bg-error/10">
              <p className="text-error font-bold">{errorText}</p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card rounded-xl border border-white/5 p-6">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Shipping Total (GHS)</p>
              <p className="text-4xl font-black text-primary mt-2">{isLoading ? "—" : `₵ ${shippingTotal.toLocaleString()}`}</p>
            </div>
            <div className="glass-card rounded-xl border border-white/5 p-6">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Units (Last 50 Batches)</p>
              <p className="text-4xl font-black text-white mt-2">{isLoading ? "—" : totalQty.toLocaleString()}</p>
            </div>
          </div>

          <div className="glass-card rounded-xl border border-white/5 inner-glow overflow-x-auto">
            <table className="min-w-[1100px] w-full border-collapse">
              <thead>
                <tr className="bg-white/5 border-b border-white/10">
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Batch</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Origin</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Shipping (GHS)</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Qty</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Transit</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Hub</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Sold</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Retail Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(isLoading ? [] : rows).map((r, i) => (
                  <motion.tr key={r.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="hover:bg-white/5 transition-colors">
                    <td className="px-4 py-4">
                      <Link href={`/batches/${r.id}`} className="font-black text-white hover:text-primary transition-colors">
                        {r.code}
                      </Link>
                      <div className="text-xs text-on-surface-variant font-semibold">{r.name || "—"}</div>
                    </td>
                    <td className="px-4 py-4 text-sm font-bold text-white/80">{r.origin || "—"}</td>
                    <td className="px-4 py-4 text-right font-black text-primary">₵ {Number(r.shippingCostGhs || 0).toLocaleString()}</td>
                    <td className="px-4 py-4 text-right font-black text-white">{Number(r.totalQty || 0).toLocaleString()}</td>
                    <td className="px-4 py-4 text-right font-black text-secondary">{Number(r.inTransitQty || 0).toLocaleString()}</td>
                    <td className="px-4 py-4 text-right font-black text-primary">{Number(r.hubQty || 0).toLocaleString()}</td>
                    <td className="px-4 py-4 text-right font-black text-on-surface-variant">{Number(r.soldQty || 0).toLocaleString()}</td>
                    <td className="px-4 py-4 text-right font-black text-white">₵ {Number(r.retailValue || 0).toLocaleString()}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
