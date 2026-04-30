"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Search } from "lucide-react";
import { listAllBatchPreorders } from "@/app/actions/batchPreorders";
import { BatchPreorderStatus } from "@prisma/client";

export default function AdminPreordersPage() {
  const { isSidebarMinimized } = useConfig();
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [take] = useState(50);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<BatchPreorderStatus | "ALL">("ALL");

  const refresh = async (nextPage?: number) => {
    const p = nextPage ?? page;
    setIsLoading(true);
    setErrorText(null);
    const r = await listAllBatchPreorders({
      page: p,
      take,
      q: q.trim() || undefined,
      status: status === "ALL" ? undefined : status,
    } as any);
    if (!r.success) {
      setRows([]);
      setTotal(0);
      setErrorText(typeof r.error === "string" ? r.error : "Failed to load");
      setIsLoading(false);
      return;
    }
    setRows((r.data as any) || []);
    setTotal(Number((r as any).total || 0));
    setPage(Number((r as any).page || p));
    setIsLoading(false);
  };

  useEffect(() => {
    refresh(1);
  }, []);

  const maxPage = useMemo(() => Math.max(1, Math.ceil(total / take)), [total, take]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">Preorders</h1>
              <p className="text-on-surface-variant text-lg font-light">Batch preorders reserved for specific customers (not added to stock).</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 w-full md:w-[420px]">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="bg-transparent outline-none text-sm font-semibold w-full text-on-surface placeholder:text-on-surface-variant"
                  placeholder="Search code, batch, customer, phone, items…"
                  type="text"
                />
              </div>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
              >
                <option value="ALL">All statuses</option>
                {Object.values(BatchPreorderStatus).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                onClick={() => refresh(1)}
                className="px-6 py-3 bg-primary text-on-primary rounded-xl font-black uppercase tracking-widest text-xs hover:brightness-110 active:scale-95 transition-all"
                type="button"
              >
                Apply
              </button>
            </div>
          </header>

          {errorText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
              <AlertCircle className="h-5 w-5 text-error mt-0.5" />
              <p className="text-sm text-error font-semibold">{errorText}</p>
            </div>
          ) : null}

          <section className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-4">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-bold text-on-surface-variant">
                Page {page} • {total} preorders
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => refresh(Math.max(1, page - 1))}
                  disabled={page <= 1 || isLoading}
                  className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Prev
                </button>
                <button
                  onClick={() => refresh(Math.min(maxPage, page + 1))}
                  disabled={page >= maxPage || isLoading}
                  className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[1100px] w-full border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Code</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Batch</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Customer</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Status</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Qty</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Amount</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {!isLoading ? (
                    rows.map((r) => (
                      <tr key={r.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-4 py-4">
                          <div className="font-black text-white">{r.code}</div>
                          <div className="text-[11px] text-on-surface-variant font-bold">{new Date(r.createdAt).toLocaleString()}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-black text-white">{r.batchCode || "—"}</div>
                          <div className="text-[11px] text-on-surface-variant font-bold">{r.batchId}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-bold text-white/90">{r.customerName}</div>
                          <div className="text-[11px] text-on-surface-variant font-bold">{r.customerPhone}</div>
                        </td>
                        <td className="px-4 py-4 text-sm font-black text-white/90">{r.status}</td>
                        <td className="px-4 py-4 text-right text-sm font-black text-secondary">{Number(r.totalQty || 0).toLocaleString()}</td>
                        <td className="px-4 py-4 text-right text-sm font-black text-primary">₵ {Number(r.totalAmount || 0).toLocaleString()}</td>
                        <td className="px-4 py-4 text-right">
                          <Link
                            href={`/batches/${r.batchId}/preorders`}
                            className="px-4 py-2 rounded-full bg-surface-container-highest border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all inline-flex"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                        Loading…
                      </td>
                    </tr>
                  )}
                  {!isLoading && rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                        No preorders found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

