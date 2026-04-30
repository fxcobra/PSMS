"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { getOrdersReport, listOrdersReportRows } from "@/app/actions/reports";
import { DeliveryType, OrderStatus } from "@prisma/client";
import Link from "next/link";
import { Download, RefreshCcw, Search } from "lucide-react";

export default function OrdersReportPage() {
  const { isSidebarMinimized } = useConfig();
  const [report, setReport] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [page, setPage] = useState(1);
  const [take] = useState(50);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<OrderStatus | "ALL">("ALL");
  const [deliveryType, setDeliveryType] = useState<DeliveryType | "ALL">("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const refreshTable = async (nextPage?: number) => {
    const p = nextPage ?? page;
    const r = await listOrdersReportRows({
      page: p,
      take,
      q: q.trim() || undefined,
      status: status === "ALL" ? undefined : status,
      deliveryType: deliveryType === "ALL" ? undefined : deliveryType,
      from: fromDate ? new Date(fromDate).toISOString() : undefined,
      to: toDate ? new Date(toDate + "T23:59:59.999Z").toISOString() : undefined,
      minAmount: minAmount.trim() ? Number(minAmount) : undefined,
      maxAmount: maxAmount.trim() ? Number(maxAmount) : undefined,
    } as any);
    if (!r.success) {
      setRows([]);
      setTotalRows(0);
      return;
    }
    setRows((r.data as any) || []);
    setTotalRows(Number((r as any).total || 0));
    setPage(Number((r as any).page || p));
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await getOrdersReport({ days: 30 });
      if (!mounted) return;
      if (!r.success) {
        setErrorText(typeof r.error === "string" ? r.error : "Failed to load");
        setReport(null);
        setIsLoading(false);
        return;
      }
      setReport(r.data);
      await refreshTable(1);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const totals = report?.totals || { orders: 0, revenue: 0, deliveryFees: 0 };
  const byStatus = useMemo(() => ((report?.byStatus || []) as any[]), [report]);
  const byDeliveryType = useMemo(() => ((report?.byDeliveryType || []) as any[]), [report]);

  const topStatus = useMemo(() => byStatus.slice().sort((a, b) => Number(b.count || 0) - Number(a.count || 0)), [byStatus]);

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-12 px-6 lg:pr-8 transition-all duration-500`}>
        <div className="max-w-[1600px] mx-auto space-y-8">
          <header>
            <h1 className="text-4xl font-black text-white tracking-tight">Orders Report</h1>
            <p className="text-on-surface-variant mt-2 text-lg font-light">Orders, revenue, and detailed order listing.</p>
          </header>

          {errorText ? (
            <div className="glass-card p-6 rounded-xl border border-error/30 bg-error/10">
              <p className="text-error font-bold">{errorText}</p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-card rounded-xl border border-white/5 p-6">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Orders</p>
              <p className="text-4xl font-black text-white mt-2">{isLoading ? "—" : Number(totals.orders || 0).toLocaleString()}</p>
            </div>
            <div className="glass-card rounded-xl border border-white/5 p-6">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Revenue (GHS)</p>
              <p className="text-4xl font-black text-primary mt-2">{isLoading ? "—" : `₵ ${Number(totals.revenue || 0).toLocaleString()}`}</p>
            </div>
            <div className="glass-card rounded-xl border border-white/5 p-6">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Delivery Fees (GHS)</p>
              <p className="text-4xl font-black text-secondary mt-2">{isLoading ? "—" : `₵ ${Number(totals.deliveryFees || 0).toLocaleString()}`}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-xl border border-white/5 inner-glow overflow-x-auto">
              <table className="min-w-[520px] w-full border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Status</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Orders</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(isLoading ? [] : topStatus).map((r, i) => (
                    <motion.tr key={r.status} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                      <td className="px-4 py-4 font-black text-white">{r.status}</td>
                      <td className="px-4 py-4 text-right font-black text-secondary">{Number(r.count || 0).toLocaleString()}</td>
                      <td className="px-4 py-4 text-right font-black text-primary">₵ {Number(r.revenue || 0).toLocaleString()}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="glass-card rounded-xl border border-white/5 inner-glow overflow-x-auto">
              <table className="min-w-[520px] w-full border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Delivery Type</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Orders</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(isLoading ? [] : byDeliveryType).map((r, i) => (
                    <motion.tr key={r.deliveryType} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                      <td className="px-4 py-4 font-black text-white">{r.deliveryType}</td>
                      <td className="px-4 py-4 text-right font-black text-secondary">{Number(r.count || 0).toLocaleString()}</td>
                      <td className="px-4 py-4 text-right font-black text-primary">₵ {Number(r.revenue || 0).toLocaleString()}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-card rounded-xl border border-white/5 inner-glow p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Orders Table</p>
                <p className="text-xs text-on-surface-variant">Search and filter across orders, buyers, products, and references.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={async () => {
                    setIsLoading(true);
                    await refreshTable(1);
                    setIsLoading(false);
                  }}
                  className="px-5 py-3 rounded-full bg-surface-container-highest border border-white/10 text-xs font-black uppercase tracking-widest hover:bg-white/10 transition-all flex items-center gap-2"
                  type="button"
                >
                  <RefreshCcw className="h-4 w-4" />
                  Refresh
                </button>
                <button
                  onClick={() => {
                    const headers = ["date", "orderId", "status", "amount", "deliveryType", "deliveryName", "soldBy", "buyerName", "buyerEmail", "buyerPhone", "qty", "items"];
                    const esc = (v: any) => {
                      const s = String(v ?? "");
                      if (/[\",\\n]/.test(s)) return `\"${s.replaceAll('\"', '\"\"')}\"`;
                      return s;
                    };
                    const rowsCsv = rows.map((r) => [
                      new Date(r.createdAt).toISOString(),
                      r.id,
                      r.status,
                      r.totalAmount,
                      r.deliveryType || "",
                      r.deliveryName || "",
                      r.soldBy || "",
                      r.buyer?.name || "",
                      r.buyer?.email || "",
                      r.buyer?.phone || "",
                      r.qty,
                      r.itemsText || "",
                    ]);
                    const csv = [headers.join(","), ...rowsCsv.map((row) => row.map(esc).join(","))].join("\n");
                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `orders-report-${new Date().toISOString().slice(0, 10)}.csv`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-5 py-3 rounded-full bg-primary text-on-primary text-xs font-black uppercase tracking-widest hover:brightness-110 transition-all flex items-center gap-2"
                  type="button"
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-4 flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="bg-transparent outline-none text-sm font-semibold w-full text-on-surface placeholder:text-on-surface-variant"
                  placeholder="Search all fields…"
                  type="text"
                />
              </div>
              <div className="lg:col-span-2">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                >
                  <option value="ALL">All statuses</option>
                  {Object.values(OrderStatus).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <select
                  value={deliveryType}
                  onChange={(e) => setDeliveryType(e.target.value as any)}
                  className="w-full bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                >
                  <option value="ALL">All delivery</option>
                  {Object.values(DeliveryType).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <input
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                  type="date"
                />
              </div>
              <div className="lg:col-span-2">
                <input
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                  type="date"
                />
              </div>
              <div className="lg:col-span-2">
                <input
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  className="w-full bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                  type="number"
                  placeholder="Min amount"
                />
              </div>
              <div className="lg:col-span-2">
                <input
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  className="w-full bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
                  type="number"
                  placeholder="Max amount"
                />
              </div>
              <div className="lg:col-span-2">
                <button
                  onClick={async () => {
                    setIsLoading(true);
                    await refreshTable(1);
                    setIsLoading(false);
                  }}
                  className="w-full bg-primary text-on-primary font-black py-3 px-5 rounded-xl hover:brightness-110 transition-all"
                  type="button"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[1100px] w-full border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Date</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Order</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Buyer</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Sold By</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Items</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Qty</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Amount</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Status</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Payment</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(isLoading ? [] : rows).map((r) => (
                    <tr key={r.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-4 text-sm text-white/90">{new Date(r.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-4">
                        <div className="font-black text-white">{r.id.slice(0, 10).toUpperCase()}</div>
                        <div className="text-[11px] text-on-surface-variant font-bold">{r.deliveryType || "—"} {r.deliveryName ? `• ${r.deliveryName}` : ""}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-white/90">{r.buyer?.name || "—"}</div>
                        <div className="text-[11px] text-on-surface-variant font-bold">{r.buyer?.email || r.buyer?.phone || "—"}</div>
                      </td>
                      <td className="px-4 py-4 text-sm font-bold text-white/90">{r.soldBy || "—"}</td>
                      <td className="px-4 py-4 text-sm text-white/90">{r.itemsText || "—"}</td>
                      <td className="px-4 py-4 text-right text-sm font-black text-secondary">{Number(r.qty || 0).toLocaleString()}</td>
                      <td className="px-4 py-4 text-right text-sm font-black text-primary">₵ {Number(r.totalAmount || 0).toLocaleString()}</td>
                      <td className="px-4 py-4 text-sm font-black text-white/90">{r.status}</td>
                      <td className="px-4 py-4 text-[11px] font-mono text-on-surface-variant">{r.paymentId || "—"}</td>
                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/orders/receipt/${r.id}`}
                          className="px-4 py-2 rounded-full bg-surface-container-highest border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all inline-flex"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {!isLoading && rows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                        No orders found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <p className="text-xs text-on-surface-variant font-bold">
                Page <span className="text-white">{page}</span> • <span className="text-white">{totalRows}</span> orders
              </p>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    const next = Math.max(1, page - 1);
                    setIsLoading(true);
                    await refreshTable(next);
                    setIsLoading(false);
                  }}
                  disabled={page <= 1}
                  className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Prev
                </button>
                <button
                  onClick={async () => {
                    const maxPage = Math.max(1, Math.ceil(totalRows / take));
                    const next = Math.min(maxPage, page + 1);
                    setIsLoading(true);
                    await refreshTable(next);
                    setIsLoading(false);
                  }}
                  disabled={page >= Math.max(1, Math.ceil(totalRows / take))}
                  className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
