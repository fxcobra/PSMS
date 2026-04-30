"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Package, Truck, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { getBatchDetails } from "@/app/actions/batch";
import { BatchPreorderStatus, InventoryStatus } from "@prisma/client";
import { listBatchPreordersForBatch, updateBatchPreorderStatus } from "@/app/actions/batchPreorders";

export default function AgentBatchDetailsPage({ params }: { params: { id: string } }) {
  const { isSidebarMinimized } = useConfig();
  const batchId = params.id;
  const [batch, setBatch] = useState<any | null>(null);
  const [preorders, setPreorders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    const [r, p] = await Promise.all([getBatchDetails(batchId), listBatchPreordersForBatch(batchId)]);
    if (!r.success) {
      setErrorText(typeof r.error === "string" ? r.error : "Failed to load batch");
      setBatch(null);
      setPreorders([]);
      setIsLoading(false);
      return;
    }
    setBatch(r.data as any);
    setPreorders(p.success ? ((p.data as any) || []) : []);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, [batchId]);

  const transitDates = useMemo(() => {
    const products = (batch?.products || []) as any[];
    const inTransitAt = products
      .map((p) => p.inTransitAt)
      .filter(Boolean)
      .map((d) => new Date(d))
      .sort((a, b) => a.getTime() - b.getTime())[0];
    const receivedAt = products
      .map((p) => p.receivedAt)
      .filter(Boolean)
      .map((d) => new Date(d))
      .sort((a, b) => a.getTime() - b.getTime())[0];
    return { inTransitAt: inTransitAt || null, receivedAt: receivedAt || null };
  }, [batch]);

  const sums = useMemo(() => {
    const list = (batch?.products || []) as any[];
    const by = new Map<string, number>();
    for (const p of list) {
      const k = String(p.status || "");
      by.set(k, (by.get(k) || 0) + Number(p.quantity || 1));
    }
    return {
      inTransit: by.get(InventoryStatus.IN_TRANSIT) || 0,
      inHub: by.get(InventoryStatus.GHANA_HUB) || 0,
      sold: by.get(InventoryStatus.SOLD) || 0,
      total: Array.from(by.values()).reduce((a, b) => a + b, 0),
    };
  }, [batch]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="space-y-3">
              <Link href="/agent/batches" className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-on-surface-variant hover:text-white transition-colors">
                <ArrowLeft className="h-4 w-4" />
                Back to Batches
              </Link>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">{batch?.code || "Batch"}</h1>
              <p className="text-on-surface-variant text-lg font-light">{batch?.name || "—"}</p>
            </div>
            <button
              onClick={refresh}
              disabled={isLoading}
              className="px-6 py-3 bg-surface-container-highest border border-white/10 rounded-full text-sm font-bold hover:bg-white/10 transition-all disabled:opacity-60"
              type="button"
            >
              Refresh
            </button>
          </header>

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

          {isLoading ? (
            <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
              <p className="text-on-surface-variant font-bold">Loading…</p>
            </div>
          ) : batch ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <section className="lg:col-span-8 glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <Package className="h-6 w-6 text-primary" />
                    <h2 className="text-xl font-black text-white">Items</h2>
                  </div>
                  <div className="text-xs text-on-surface-variant font-bold">{(batch.products || []).length} records</div>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-[900px] w-full border-collapse">
                    <thead>
                      <tr className="bg-white/5 border-b border-white/10">
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Device</th>
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Qty</th>
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Status</th>
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">In Transit</th>
                        <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Received</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(batch.products || []).map((p: any) => (
                        <tr key={p.id} className="hover:bg-white/5 transition-colors">
                          <td className="px-4 py-4">
                            <div className="font-black text-white">{p.name}</div>
                            <div className="text-[11px] text-on-surface-variant font-bold">
                              {(p.storage || "—") + (p.ram ? ` • ${p.ram}` : "")} • {p.grade}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right text-sm font-black text-secondary">{Number(p.quantity || 1).toLocaleString()}</td>
                          <td className="px-4 py-4 text-sm font-black text-white/90">{p.status}</td>
                          <td className="px-4 py-4 text-sm text-white/80">{p.inTransitAt ? new Date(p.inTransitAt).toLocaleDateString() : "—"}</td>
                          <td className="px-4 py-4 text-sm text-white/80">{p.receivedAt ? new Date(p.receivedAt).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                      {(batch.products || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                            No items in this batch.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>

                <div className="mt-10 border-t border-white/5 pt-8 space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-black text-white">Preorders</h3>
                      <p className="text-xs text-on-surface-variant font-bold mt-1">Ready, Delivered, Cancelled are handled here by sales agents.</p>
                    </div>
                    <div className="text-xs font-black text-white/80">{preorders.length} orders</div>
                  </div>

                  {preorders.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-on-surface-variant font-bold">No preorders for this batch.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {preorders.map((o) => (
                        <div key={o.id} className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                            <div>
                              <p className="text-white font-black">{o.code}</p>
                              <p className="text-xs text-on-surface-variant font-bold">{o.customerName} • {o.customerPhone}</p>
                            </div>
                            <div className="px-4 py-3 rounded-xl bg-surface-container-high border border-white/10 text-sm font-black text-white outline-none">
                              {o.status}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(o.items || []).map((it: any) => (
                              <div key={it.id} className="p-4 rounded-2xl bg-surface-container/40 border border-white/10">
                                <p className="text-white font-bold text-sm">{it.name}</p>
                                <p className="text-[11px] text-on-surface-variant font-bold">
                                  Qty: {it.quantity} • ₵ {Number(it.unitPrice || 0).toLocaleString()}
                                </p>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {o.status === BatchPreorderStatus.RECEIVED ? (
                              <button
                                onClick={async () => {
                                  setErrorText(null);
                                  setStatusText(null);
                                  const r = await updateBatchPreorderStatus({ orderId: o.id, status: BatchPreorderStatus.READY });
                                  if (!r.success) {
                                    setErrorText(typeof r.error === "string" ? r.error : "Failed");
                                    return;
                                  }
                                  const sms = (r as any).sms as any;
                                  const smsStatus = sms?.data?.status;
                                  if (sms && sms.success === false && smsStatus !== "SENT") {
                                    setErrorText(typeof sms.error === "string" ? sms.error : "SMS failed");
                                    setStatusText("Marked READY (SMS failed).");
                                  } else if (smsStatus === "SKIPPED") {
                                    setStatusText("Marked READY (SMS skipped).");
                                  } else {
                                    setStatusText("Marked READY (SMS sent).");
                                  }
                                  await refresh();
                                }}
                                className="px-5 py-3 rounded-xl bg-primary text-on-primary font-black uppercase tracking-widest text-[10px] hover:brightness-110 active:scale-95 transition-all"
                                type="button"
                              >
                                Mark Ready
                              </button>
                            ) : null}
                            {o.status === BatchPreorderStatus.READY ? (
                              <button
                                onClick={async () => {
                                  setErrorText(null);
                                  setStatusText(null);
                                  const r = await updateBatchPreorderStatus({ orderId: o.id, status: BatchPreorderStatus.DELIVERED });
                                  if (!r.success) {
                                    setErrorText(typeof r.error === "string" ? r.error : "Failed");
                                    return;
                                  }
                                  const sms = (r as any).sms as any;
                                  const smsStatus = sms?.data?.status;
                                  if (sms && sms.success === false && smsStatus !== "SENT") {
                                    setErrorText(typeof sms.error === "string" ? sms.error : "SMS failed");
                                    setStatusText("Marked DELIVERED (SMS failed).");
                                  } else if (smsStatus === "SKIPPED") {
                                    setStatusText("Marked DELIVERED (SMS skipped).");
                                  } else {
                                    setStatusText("Marked DELIVERED (SMS sent).");
                                  }
                                  await refresh();
                                }}
                                className="px-5 py-3 rounded-xl bg-secondary text-on-secondary font-black uppercase tracking-widest text-[10px] hover:brightness-110 active:scale-95 transition-all"
                                type="button"
                              >
                                Mark Delivered
                              </button>
                            ) : null}
                            {o.status !== BatchPreorderStatus.DELIVERED && o.status !== BatchPreorderStatus.CANCELLED ? (
                              <button
                                onClick={async () => {
                                  setErrorText(null);
                                  setStatusText(null);
                                  const r = await updateBatchPreorderStatus({ orderId: o.id, status: BatchPreorderStatus.CANCELLED });
                                  if (!r.success) {
                                    setErrorText(typeof r.error === "string" ? r.error : "Failed");
                                    return;
                                  }
                                  const sms = (r as any).sms as any;
                                  const smsStatus = sms?.data?.status;
                                  if (sms && sms.success === false && smsStatus !== "SENT") {
                                    setErrorText(typeof sms.error === "string" ? sms.error : "SMS failed");
                                    setStatusText("Cancelled (SMS failed).");
                                  } else if (smsStatus === "SKIPPED") {
                                    setStatusText("Cancelled (SMS skipped).");
                                  } else {
                                    setStatusText("Cancelled (SMS sent).");
                                  }
                                  await refresh();
                                }}
                                className="px-5 py-3 rounded-xl bg-error/10 border border-error/20 text-error font-black uppercase tracking-widest text-[10px] hover:bg-error/20 active:scale-95 transition-all"
                                type="button"
                              >
                                Cancel
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <aside className="lg:col-span-4 space-y-6">
                <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Batch Dates</p>
                  <div className="space-y-2 text-sm text-on-surface-variant">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" />
                      <span>Created: {batch.createdAt ? new Date(batch.createdAt).toLocaleDateString() : "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-secondary" />
                      <span>In transit: {transitDates.inTransitAt ? transitDates.inTransitAt.toLocaleDateString() : "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>Received: {transitDates.receivedAt ? transitDates.receivedAt.toLocaleDateString() : "—"}</span>
                    </div>
                  </div>
                </div>

                <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Counts</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                      <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Total</p>
                      <p className="text-2xl font-black text-white">{Number(sums.total).toLocaleString()}</p>
                    </div>
                    <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                      <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Hub</p>
                      <p className="text-2xl font-black text-primary">{Number(sums.inHub).toLocaleString()}</p>
                    </div>
                    <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                      <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Transit</p>
                      <p className="text-2xl font-black text-secondary">{Number(sums.inTransit).toLocaleString()}</p>
                    </div>
                    <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                      <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Sold</p>
                      <p className="text-2xl font-black text-white">{Number(sums.sold).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
