"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { getRmaItems, getReturnHistory, updateRmaStatus } from "@/app/actions/rma";
import { listWarehouses } from "@/app/actions/warehouse";
import { InventoryStatus } from "@prisma/client";
import { AlertCircle, CheckCircle2, RefreshCcw, Search, ShieldAlert, Wrench } from "lucide-react";

type RmaItem = {
  id: string;
  name: string;
  brand?: string;
  specs?: string;
  identifier: string | null;
  location: string | null;
  grade?: string;
  price?: number;
  quantity?: number;
  updatedAt?: string | Date;
  returnInfo?: {
    orderId: string;
    createdAt: string | Date;
    qty: number;
    reason: string;
    paymentMethod: string;
    cashierName: string | null;
  } | null;
};

export default function RMAManagement() {
  const { isSidebarMinimized } = useConfig();
  const [tab, setTab] = useState<"IN_RETURNS" | "HISTORY">("IN_RETURNS");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<RmaItem[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [location, setLocation] = useState("");
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string }>>([]);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    if (tab === "IN_RETURNS") {
      const r = await getRmaItems();
      const data = r.success ? ((r.data as any) || []) : [];
      setItems(data);
      setActiveId((prev) => prev ?? (data[0]?.id ?? null));
    } else {
      const r = await getReturnHistory({ take: 250 });
      const data = r.success ? ((r.data as any) || []) : [];
      setHistory(data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, [tab]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await listWarehouses();
      if (!mounted) return;
      if (!r.success) {
        setWarehouses([]);
        return;
      }
      setWarehouses(((r.data as any) || []).map((w: any) => ({ id: w.id, name: w.name })));
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (tab === "HISTORY") {
      if (!q) return history;
      return history.filter((h: any) => {
        const hay = `${h?.product?.name || ""} ${h?.product?.identifier || ""} ${h?.orderId || ""} ${h?.paymentId || ""} ${h?.customer?.name || ""} ${h?.customer?.phone || ""} ${h?.reason || ""} ${h?.cashierName || ""}`.toLowerCase();
        return hay.includes(q);
      });
    }
    if (!q) return items;
    return items.filter((i) => {
      const hay = `${i.name} ${i.brand || ""} ${i.identifier || ""} ${(i as any)?.returnInfo?.reason || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, history, query, tab]);

  const active = useMemo(() => {
    if (tab !== "IN_RETURNS") return null;
    return (filtered as any[]).find((x) => x.id === activeId) || (filtered as any[])[0] || null;
  }, [filtered, activeId, tab]);

  useEffect(() => {
    setLocation(active?.location || "");
  }, [active?.id, active?.location]);

  const totalQty = useMemo(() => items.reduce((sum, i) => sum + (i.quantity || 1), 0), [items]);

  const fmtDateTime = (d?: string | Date) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleString();
    } catch {
      return "—";
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-32 px-6 md:px-10 max-w-[1800px] mx-auto relative overflow-hidden transition-all duration-500`}>
        <div className="relative z-10 space-y-10">
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="space-y-3">
              <motion.span
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-error text-[10px] font-black tracking-[0.3em] uppercase bg-error/10 px-4 py-1.5 rounded-full border border-error/20 inline-flex items-center gap-2"
              >
                <ShieldAlert className="h-4 w-4" />
                Returns
              </motion.span>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-5xl md:text-6xl font-black tracking-tighter text-white"
              >
                Returns <span className="text-primary italic">Center</span>
              </motion.h1>
              <p className="text-on-surface-variant max-w-2xl mt-2 text-lg font-light">
                View devices in Returns (RMA), update status/location, and review the return history.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <div className="relative group w-full sm:w-80">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-primary h-5 w-5" />
                <input
                  className="bg-surface-container-low border border-white/5 rounded-full py-4 pl-14 pr-8 text-sm w-full focus:ring-2 focus:ring-primary/30 transition-all outline-none text-white font-medium"
                  placeholder={tab === "HISTORY" ? "Search returns history..." : "Search model / identifier / reason..."}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <button
                onClick={refresh}
                className="bg-surface-container-highest border border-white/10 font-black uppercase tracking-widest text-[10px] rounded-full px-6 py-4 hover:bg-primary/10 hover:text-primary transition-all flex items-center justify-center gap-2"
                type="button"
              >
                <RefreshCcw className="h-4 w-4" />
                Refresh
              </button>
            </div>
          </header>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setTab("IN_RETURNS")}
              className={`px-6 py-3 rounded-full border text-[10px] font-black uppercase tracking-widest transition-all ${
                tab === "IN_RETURNS"
                  ? "bg-primary/15 text-primary border-primary/25"
                  : "bg-white/5 text-white/70 border-white/10 hover:bg-white/10"
              }`}
              type="button"
            >
              In Returns (RMA)
            </button>
            <button
              onClick={() => setTab("HISTORY")}
              className={`px-6 py-3 rounded-full border text-[10px] font-black uppercase tracking-widest transition-all ${
                tab === "HISTORY"
                  ? "bg-primary/15 text-primary border-primary/25"
                  : "bg-white/5 text-white/70 border-white/10 hover:bg-white/10"
              }`}
              type="button"
            >
              Returns History
            </button>
          </div>

          <div className="bg-white/5 backdrop-blur-xl rounded-full px-8 py-4 flex items-center gap-4 border border-white/10 shadow-2xl w-fit">
            <Wrench className="text-primary h-6 w-6" />
            <span className="text-sm font-black uppercase tracking-widest text-white">
              {tab === "IN_RETURNS" ? `${items.length} Items • ${totalQty} Units` : `${history.length} Events`}
            </span>
          </div>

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

          {tab === "HISTORY" ? (
            <section className="glass-card rounded-2xl border border-white/5 inner-glow overflow-hidden">
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-on-surface-variant">Return History</p>
                <span className="text-[10px] font-bold text-zinc-500 uppercase bg-white/5 px-3 py-1 rounded-full border border-white/5">Latest First</span>
              </div>
              {isLoading ? (
                <div className="p-6">
                  <p className="text-on-surface-variant font-bold">Loading return history…</p>
                </div>
              ) : (filtered as any[]).length === 0 ? (
                <div className="p-6">
                  <p className="text-on-surface-variant font-bold">No return history found.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left">
                    <thead className="bg-white/5">
                      <tr>
                        <th className="px-6 py-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">When</th>
                        <th className="px-6 py-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Product</th>
                        <th className="px-6 py-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Qty</th>
                        <th className="px-6 py-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Description</th>
                        <th className="px-6 py-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Cashier</th>
                        <th className="px-6 py-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Order</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(filtered as any[]).map((h: any) => (
                        <tr key={h.id} className="border-t border-white/5">
                          <td className="px-6 py-4 text-xs text-white/80 font-bold whitespace-nowrap">{fmtDateTime(h.createdAt)}</td>
                          <td className="px-6 py-4 min-w-[260px]">
                            <p className="text-sm font-bold text-white truncate">{h?.product?.name || "—"}</p>
                            <p className="text-[10px] text-zinc-500 font-mono font-bold tracking-widest uppercase truncate">
                              IMEI: {h?.product?.identifier || "—"} {h?.product?.grade ? `• ${String(h.product.grade)}` : ""}
                            </p>
                            <p className="text-[10px] text-zinc-500 font-bold truncate">
                              {h?.customer?.name || "Walk-in"} {h?.customer?.phone ? `• ${h.customer.phone}` : ""}
                            </p>
                          </td>
                          <td className="px-6 py-4 text-xs text-white font-black whitespace-nowrap">{Number(h?.qty || 0) || 0}</td>
                          <td className="px-6 py-4 text-xs text-white/80 font-bold max-w-[520px]">
                            <span className="line-clamp-2">{String(h?.reason || "—")}</span>
                            <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mt-2">
                              {h?.paymentMethod ? String(h.paymentMethod) : "—"}
                            </p>
                          </td>
                          <td className="px-6 py-4 text-xs text-white/80 font-bold whitespace-nowrap">{h?.cashierName || "—"}</td>
                          <td className="px-6 py-4 text-xs text-white/80 font-bold whitespace-nowrap">
                            <span className="font-mono">{String(h?.orderId || "").slice(0, 10).toUpperCase() || "—"}</span>
                            {h?.paymentId ? <p className="text-[10px] text-zinc-500 font-mono truncate">{String(h.paymentId)}</p> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <section className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-on-surface-variant">In Returns</h3>
                  <span className="text-[10px] font-bold text-zinc-500 uppercase bg-white/5 px-3 py-1 rounded-full border border-white/5">Latest Updated</span>
                </div>

                {isLoading ? (
                  <div className="glass-card p-8 rounded-xl border border-white/5 inner-glow">
                    <p className="text-on-surface-variant font-bold">Loading returns…</p>
                  </div>
                ) : (filtered as any[]).length === 0 ? (
                  <div className="glass-card p-8 rounded-xl border border-white/5 inner-glow">
                    <p className="text-on-surface-variant font-bold">No items in returns.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(filtered as any[]).map((ticket: any, i: number) => {
                      const selected = ticket.id === (active?.id || null);
                      const reason = String(ticket?.returnInfo?.reason || "").trim();
                      return (
                        <motion.button
                          key={ticket.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.03 }}
                          onClick={() => setActiveId(ticket.id)}
                          className={`w-full text-left glass-card p-6 rounded-xl border transition-all duration-300 group relative overflow-hidden inner-glow ${
                            selected ? "border-primary/40 bg-primary/5" : "border-white/5 hover:bg-white/5"
                          }`}
                          type="button"
                        >
                          <div className="flex justify-between items-start gap-6 relative z-10">
                            <div className="flex items-center gap-5 min-w-0">
                              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500 ${selected ? "bg-primary/15 text-primary" : "bg-white/5 text-white/80"}`}>
                                <Wrench className="h-7 w-7" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-lg font-bold text-white mb-1 truncate">{ticket.name}</h4>
                                <p className="text-xs text-zinc-500 font-mono font-bold tracking-widest uppercase truncate">
                                  {ticket.brand ? `${ticket.brand} • ` : ""}ID: {ticket.identifier || "—"}
                                </p>
                                {reason ? (
                                  <p className="text-xs text-white/70 font-bold mt-2 line-clamp-2">
                                    {reason}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] px-4 py-1.5 rounded-full border bg-error/10 text-error border-error/20">
                              RMA
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest mt-4 relative z-10">
                            <span className="text-zinc-500">{ticket.id.slice(0, 8)}</span>
                            <span className="text-zinc-500">{ticket.location || "—"}</span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </section>

              <aside className="lg:col-span-5 space-y-8">
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="glass-card p-8 rounded-xl inner-glow border border-white/5 sticky top-28 shadow-premium overflow-hidden"
                >
                <div className="flex justify-between items-start gap-6 mb-8">
                  <div className="min-w-0">
                    <h3 className="text-3xl font-black text-white italic tracking-tighter mb-1">Unit Details</h3>
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.3em] truncate">
                      {active ? `Product ${active.id}` : "No selection"}
                    </p>
                  </div>
                </div>

                {!active ? (
                  <div className="p-6 rounded-2xl bg-white/5 border border-white/10">
                    <p className="text-on-surface-variant font-bold">Select an item from the list.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Model</p>
                        <p className="text-sm font-bold text-white">{active.name}</p>
                        <p className="text-[10px] text-on-surface-variant mt-1">{active.brand || "—"}</p>
                      </div>
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Identifier</p>
                        <p className="text-sm font-bold text-white font-mono">{active.identifier || "—"}</p>
                        <p className="text-[10px] text-on-surface-variant mt-1">Qty: {active.quantity || 1}</p>
                      </div>
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Condition</p>
                        <p className="text-sm font-bold text-white">{active.grade || "—"}</p>
                        <p className="text-[10px] text-on-surface-variant mt-1">Retail: ₵ {active.price != null ? Number(active.price).toLocaleString() : "—"}</p>
                      </div>
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Last Updated</p>
                        <p className="text-sm font-bold text-white">{fmtDateTime(active.updatedAt)}</p>
                        <p className="text-[10px] text-on-surface-variant mt-1">Status: RMA</p>
                      </div>
                    </div>

                    {String((active as any)?.returnInfo?.reason || "").trim() ? (
                      <div className="bg-white/5 p-5 rounded-2xl border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Return Description</p>
                        <p className="text-sm font-bold text-white/90 whitespace-pre-wrap">{String((active as any).returnInfo.reason)}</p>
                        <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mt-3">
                          {fmtDateTime((active as any).returnInfo.createdAt)} • {(active as any).returnInfo.paymentMethod || "—"} • {(active as any).returnInfo.cashierName || "—"}
                        </p>
                      </div>
                    ) : null}

                    <div>
                      <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Location (optional)</label>
                      <select
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                      >
                        <option value="">—</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.name}>
                            {w.name}
                          </option>
                        ))}
                        {warehouses.length === 0 && location ? <option value={location}>{location}</option> : null}
                      </select>
                    </div>

                    <div className="flex gap-4">
                      <button
                        onClick={async () => {
                          if (!active) return;
                          setIsSaving(true);
                          setErrorText(null);
                          setStatusText(null);
                          const res = await updateRmaStatus({
                            productId: active.id,
                            status: InventoryStatus.GHANA_HUB,
                            location: location.trim() || undefined,
                          });
                          if (!res.success) {
                            setErrorText(typeof res.error === "string" ? res.error : "Failed to update");
                            setIsSaving(false);
                            return;
                          }
                          setStatusText("Moved to Ghana Hub");
                          await refresh();
                          setIsSaving(false);
                        }}
                        disabled={isSaving}
                        className="flex-1 bg-primary text-on-primary py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-[0_10px_30px_rgba(0,240,252,0.3)] hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                        type="button"
                      >
                        {isSaving ? "Updating…" : "Move to Ghana Hub"}
                      </button>
                      <button
                        onClick={async () => {
                          if (!active) return;
                          setIsSaving(true);
                          setErrorText(null);
                          setStatusText(null);
                          const res = await updateRmaStatus({
                            productId: active.id,
                            status: InventoryStatus.RMA,
                            location: location.trim() || undefined,
                          });
                          if (!res.success) {
                            setErrorText(typeof res.error === "string" ? res.error : "Failed to update");
                            setIsSaving(false);
                            return;
                          }
                          setStatusText("Saved");
                          await refresh();
                          setIsSaving(false);
                        }}
                        disabled={isSaving}
                        className="flex-1 bg-white/5 text-zinc-200 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] hover:bg-white/10 transition-all border border-white/10 active:scale-95 disabled:opacity-60"
                        type="button"
                      >
                        {isSaving ? "Updating…" : "Save RMA"}
                      </button>
                    </div>
                  </div>
                )}
                </motion.div>
              </aside>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
