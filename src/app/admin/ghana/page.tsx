"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  Truck, 
  Package, 
  RefreshCcw,
  CheckCircle2,
  AlertCircle,
  Search,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getGhanaHubOverview, listIncomingBatches, markBatchReceived, listBatchHistory } from "@/app/actions/ghana";
import Link from "next/link";
import { useSession } from "next-auth/react";

export default function GhanaOperations() {
  const { isSidebarMinimized } = useConfig();
  const { data: session } = useSession();
  const role = (session?.user as any)?.role as string | undefined;
  const [activeTab, setActiveTab] = useState<"incoming" | "history">("incoming");

  const [batches, setBatches] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [incomingQuery, setIncomingQuery] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyFilter, setHistoryFilter] = useState<"all" | "incoming" | "received" | "sold">("all");

  const [isLoading, setIsLoading] = useState(true);
  const [overview, setOverview] = useState<{ inTransitQty: number; hubQty: number; hubValueGhs: number } | null>(null);
  const [isMarkingId, setIsMarkingId] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);

  const refreshIncoming = async () => {
    setIsLoading(true);
    const [incomingRes, overviewRes] = await Promise.all([listIncomingBatches({ q: incomingQuery.trim() || undefined }), getGhanaHubOverview()]);
    setBatches(incomingRes.success ? (incomingRes.data as any) : []);
    setOverview(overviewRes.success ? (overviewRes.data as any) : null);
    setIsLoading(false);
  };

  const refreshHistory = async (page = historyPage) => {
    setIsLoading(true);
    const res = await listBatchHistory({ page, take: 20, q: historyQuery.trim() || undefined, filter: historyFilter });
    if (res.success) {
      setHistory(res.data as any);
      setHistoryTotal(res.total || 0);
    }
    setIsLoading(false);
  };

  const refresh = async () => {
    if (activeTab === "incoming") await refreshIncoming();
    else await refreshHistory();
  };

  useEffect(() => {
    refresh();
  }, [activeTab, historyPage]);

  const totalInTransitQty = useMemo(() => batches.reduce((sum, b) => sum + (b.inTransitQty || 0), 0), [batches]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-12 px-6 lg:pr-8 transition-all duration-500`}>
        <div className="max-w-[1800px] mx-auto space-y-8">
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-secondary font-bold text-xs uppercase tracking-widest">Kumasi, Ghana Hub</span>
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-4xl md:text-5xl font-bold mt-2 tracking-tight"
              >
                Receive Batches
              </motion.h1>
            </div>
            <div className="flex gap-3">
              <div className="glass-card px-4 py-2 rounded-full flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-primary shadow-[0_0_10px_rgb(var(--color-primary))]" />
                <span className="text-sm font-medium">System Online</span>
              </div>
            </div>
          </header>

          <div className="flex gap-4 border-b border-white/10 pb-4">
            <button
              onClick={() => setActiveTab("incoming")}
              className={`px-6 py-2 rounded-full font-bold text-sm transition-all ${
                activeTab === "incoming" ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface hover:bg-surface-bright"
              }`}
            >
              Incoming Shipments
            </button>
            <button
              onClick={() => { setActiveTab("history"); setHistoryPage(1); }}
              className={`px-6 py-2 rounded-full font-bold text-sm transition-all ${
                activeTab === "history" ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface hover:bg-surface-bright"
              }`}
            >
              Batch History
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <motion.section 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="md:col-span-8 glass-card rounded-xl p-8 relative overflow-hidden group inner-glow"
            >
              <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                <Truck className="h-32 w-32" />
              </div>
              <div className="relative z-10">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8">
                  <div>
                    <h3 className="text-2xl font-bold mb-1">{activeTab === "incoming" ? "Incoming Batches" : "Batch History"}</h3>
                    {activeTab === "incoming" && (
                      <p className="text-on-surface-variant">{isLoading ? "Loading…" : `${batches.length} active shipments • ${totalInTransitQty} units in transit`}</p>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    {activeTab === "incoming" ? (
                      <div className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3">
                        <Search className="h-4 w-4 text-on-surface-variant" />
                        <input
                          value={incomingQuery}
                          onChange={(e) => setIncomingQuery(e.target.value)}
                          className="bg-transparent outline-none text-sm font-semibold w-56 text-on-surface placeholder:text-on-surface-variant"
                          placeholder="Search batches (code, origin, name)"
                          type="text"
                        />
                      </div>
                    ) : null}
                    {activeTab === "history" ? (
                      <>
                        <div className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3">
                          <Search className="h-4 w-4 text-on-surface-variant" />
                          <input
                            value={historyQuery}
                            onChange={(e) => setHistoryQuery(e.target.value)}
                            className="bg-transparent outline-none text-sm font-semibold w-56 text-on-surface placeholder:text-on-surface-variant"
                            placeholder="Search batches (code, origin, name)"
                            type="text"
                          />
                        </div>
                        <select
                          value={historyFilter}
                          onChange={(e) => setHistoryFilter(e.target.value as any)}
                          className="bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                        >
                          <option value="all">All</option>
                          <option value="incoming">In Transit</option>
                          <option value="received">Received</option>
                          <option value="sold">Sold</option>
                        </select>
                      </>
                    ) : null}
                    {activeTab === "incoming" && (
                      <div className="hidden" />
                    )}
                    <button
                      onClick={refresh}
                      className="bg-surface-container-highest border border-white/10 font-bold py-3 px-5 rounded-xl hover:bg-primary/10 hover:text-primary transition-all flex items-center justify-center gap-2"
                      type="button"
                    >
                      <RefreshCcw className="h-5 w-5" />
                      Apply
                    </button>
                  </div>
                </div>

                {activeTab === "incoming" ? (
                  <div className="space-y-4">
                    {isLoading ? (
                      <div className="p-6 bg-surface-container-low rounded-lg border border-white/5">
                        <p className="text-on-surface-variant font-bold">Loading incoming batches…</p>
                      </div>
                    ) : batches.length === 0 ? (
                      <div className="p-6 bg-surface-container-low rounded-lg border border-white/5">
                        <p className="text-on-surface-variant font-bold">No batches currently in transit.</p>
                      </div>
                    ) : (
                      batches.map((batch) => {
                        const percent = batch.totalQty > 0 ? Math.round((batch.inTransitQty / batch.totalQty) * 100) : 0;
                        return (
                          <div key={batch.id} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-6 bg-surface-container-low rounded-lg border border-white/5 hover:border-primary/20 transition-colors">
                            <div className="flex items-center gap-6">
                              <div className="w-14 h-14 rounded-xl bg-primary-container/20 flex items-center justify-center">
                                <Package className="h-6 w-6 text-primary" />
                              </div>
                              <div className="space-y-1">
                                <h4 className="font-bold text-lg">
                                  Batch #{batch.code}
                                  {batch.name ? <span className="text-on-surface-variant font-semibold text-sm"> • {batch.name}</span> : null}
                                </h4>
                                <p className="text-sm text-on-surface-variant">
                                  {batch.origin ? `${batch.origin} • ` : ""}{batch.inTransitQty} units in transit{batch.expectedCount ? ` • Expected: ${batch.expectedCount}` : ""}
                                </p>
                                {Array.isArray(batch.devices) && batch.devices.length > 0 ? (
                                  <div className="mt-2 space-y-1">
                                    {batch.devices.map((d: any) => (
                                      <div key={d.label} className="text-[11px] text-on-surface-variant flex items-center justify-between gap-3">
                                        <span className="truncate">{d.label}</span>
                                        <span className="font-bold text-white/90">{d.qty}</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : null}
                                {batch.eta ? (
                                  <p className="text-xs text-on-surface-variant">
                                    ETA: {new Date(batch.eta).toLocaleDateString()}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-end">
                              <div className="text-right min-w-[180px]">
                                <div className="text-xs font-bold text-primary mb-1">IN TRANSIT</div>
                                <div className="h-1.5 w-40 bg-surface-container-highest rounded-full overflow-hidden">
                                  <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
                                </div>
                                <div className="text-[10px] text-on-surface-variant mt-2">{percent}% of batch still in transit</div>
                              </div>
                              <button
                                onClick={async () => {
                                  setStatusText(null);
                                  setIsMarkingId(batch.id);
                                  const res = await markBatchReceived({ batchId: batch.id, location: "Kumasi Hub" });
                                  if (!res.success) {
                                    setStatusText(typeof res.error === "string" ? res.error : "Failed to mark received");
                                    setIsMarkingId(null);
                                    return;
                                  }
                                  setStatusText(`Marked ${res.data.count} units as received for batch ${batch.code}`);
                                  await refreshIncoming();
                                  setIsMarkingId(null);
                                }}
                                disabled={isMarkingId === batch.id || batch.inTransitQty <= 0}
                                className="bg-primary text-on-primary font-bold py-3 px-5 rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-60 disabled:hover:scale-100"
                                type="button"
                              >
                                {isMarkingId === batch.id ? "Marking…" : "Mark Received"}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/5 bg-white/5">
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Batch Code</th>
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Origin</th>
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Total Qty</th>
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Status Breakdown</th>
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">In Transit</th>
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Received</th>
                            <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Created</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {history.map((b) => (
                            <tr key={b.id} className="hover:bg-white/5 transition-colors">
                              <td className="p-4">
                                <Link
                                  href={role === "AGENT" ? `/agent/batches/${b.id}` : `/batches/${b.id}`}
                                  className="font-bold text-white text-sm hover:text-primary transition-colors"
                                >
                                  {b.code}
                                </Link>
                                <p className="text-xs text-on-surface-variant">{b.name || "—"}</p>
                              </td>
                              <td className="p-4 text-sm text-white">{b.origin || "—"}</td>
                              <td className="p-4 text-sm font-bold text-white">{b.totalQty}</td>
                              <td className="p-4">
                                <div className="flex flex-col gap-1 text-[10px] font-mono">
                                  {b.ghanaQty > 0 && <span className="text-primary">Hub: {b.ghanaQty}</span>}
                                  {b.soldQty > 0 && <span className="text-secondary">Sold: {b.soldQty}</span>}
                                  {b.inTransitQty > 0 && <span className="text-tertiary">Transit: {b.inTransitQty}</span>}
                                </div>
                              </td>
                              <td className="p-4 text-sm text-white">
                                {b.inTransitAt ? new Date(b.inTransitAt).toLocaleDateString() : "—"}
                              </td>
                              <td className="p-4 text-sm text-white">
                                {b.receivedAt ? new Date(b.receivedAt).toLocaleDateString() : "—"}
                              </td>
                              <td className="p-4 text-sm text-white">
                                {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : "—"}
                              </td>
                            </tr>
                          ))}
                          {history.length === 0 && !isLoading && (
                            <tr>
                              <td colSpan={7} className="p-8 text-center text-on-surface-variant">No history found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    {/* Pagination */}
                    {historyTotal > 0 && (
                      <div className="p-4 border-t border-white/5 flex items-center justify-between bg-surface-container-low rounded-b-xl">
                        <p className="text-sm text-on-surface-variant">
                          Showing <span className="text-white font-medium">{(historyPage - 1) * 20 + 1}</span> to <span className="text-white font-medium">{Math.min(historyPage * 20, historyTotal)}</span> of <span className="text-white font-medium">{historyTotal}</span>
                        </p>
                        <div className="flex gap-2">
                          <button
                            disabled={historyPage === 1}
                            onClick={() => setHistoryPage(p => p - 1)}
                            className="p-2 rounded-lg bg-surface-container hover:bg-surface-bright disabled:opacity-50 transition-colors"
                          >
                            <ChevronLeft className="h-5 w-5" />
                          </button>
                          <button
                            disabled={historyPage * 20 >= historyTotal}
                            onClick={() => setHistoryPage(p => p + 1)}
                            className="p-2 rounded-lg bg-surface-container hover:bg-surface-bright disabled:opacity-50 transition-colors"
                          >
                            <ChevronRight className="h-5 w-5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.section>

            <motion.section 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="md:col-span-4 glass-card rounded-xl p-8 flex flex-col justify-between inner-glow"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold">Ghana Hub Stock</h3>
                  <CheckCircle2 className="text-secondary h-6 w-6" />
                </div>

                <div className="bg-surface-container-highest/40 rounded-xl border border-white/10 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">In Transit</span>
                    <span className="text-lg font-black text-white">{overview ? overview.inTransitQty : "—"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">At Hub</span>
                    <span className="text-lg font-black text-white">{overview ? overview.hubQty : "—"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Value (GHS)</span>
                    <span className="text-lg font-black text-white">
                      {overview ? `₵ ${overview.hubValueGhs.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "—"}
                    </span>
                  </div>
                </div>

                {statusText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
                    <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                    <p className="text-sm text-primary font-semibold">{statusText}</p>
                  </div>
                ) : null}
              </div>
              <div className="mt-6">
                <button
                  onClick={refresh}
                  className="w-full py-4 rounded-xl bg-surface-container-highest border border-white/10 font-bold hover:bg-primary/10 hover:text-primary transition-all flex items-center justify-center gap-2"
                  type="button"
                >
                  <RefreshCcw className="h-5 w-5" />
                  Refresh Overview
                </button>
              </div>
            </motion.section>
            <div className="md:col-span-12">
              {!isLoading && !overview ? (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
                  <AlertCircle className="h-5 w-5 text-error mt-0.5" />
                  <p className="text-sm text-error font-semibold">Failed to load Ghana overview.</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
