"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Search, Users } from "lucide-react";
import { listCustomers } from "@/app/actions/customers";

export default function AdminCustomersPage() {
  const { isSidebarMinimized } = useConfig();
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [take] = useState(50);
  const [q, setQ] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const refresh = async (nextPage?: number) => {
    const p = nextPage ?? page;
    setIsLoading(true);
    setErrorText(null);
    const r = await listCustomers({ page: p, take, q: q.trim() || undefined } as any);
    if (!r.success) {
      setRows([]);
      setTotal(0);
      setErrorText(typeof r.error === "string" ? r.error : "Failed to load customers");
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
            <div className="space-y-3">
              <span className="text-primary text-[10px] font-black tracking-[0.3em] uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 inline-flex items-center gap-2">
                <Users className="h-4 w-4" />
                Manager Only
              </span>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">Customers</h1>
              <p className="text-on-surface-variant text-lg font-light">Browse customers and open their ledger.</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 w-full md:w-[420px]">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="bg-transparent outline-none text-sm font-semibold w-full text-on-surface placeholder:text-on-surface-variant"
                  placeholder="Search name, email, phone…"
                  type="text"
                />
              </div>
              <button
                onClick={() => refresh(1)}
                className="px-6 py-3 bg-primary text-on-primary rounded-xl font-black uppercase tracking-widest text-xs hover:brightness-110 active:scale-95 transition-all"
                type="button"
              >
                Search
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
                Page {page} • {total} customers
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
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Customer</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Contact</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Orders</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Total Spent</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Outstanding</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Ledger</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                        Loading…
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                        No customers found.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-4 py-4">
                          <div className="font-black text-white">{r.name || "—"}</div>
                          <div className="text-[11px] text-on-surface-variant font-bold">{new Date(r.createdAt).toLocaleDateString()}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm font-bold text-white/90">{r.email || "—"}</div>
                          <div className="text-[11px] text-on-surface-variant font-bold">{r.phone || "—"}</div>
                        </td>
                        <td className="px-4 py-4 text-right text-sm font-black text-white/90">{Number(r.ordersCount || 0).toLocaleString()}</td>
                        <td className="px-4 py-4 text-right text-sm font-black text-primary">₵ {Number(r.totalSpent || 0).toLocaleString()}</td>
                        <td className="px-4 py-4 text-right text-sm font-black text-secondary">₵ {Number(r.outstanding || 0).toLocaleString()}</td>
                        <td className="px-4 py-4 text-right">
                          <Link
                            href={`/admin/customers/${r.id}`}
                            className="px-4 py-2 rounded-full bg-surface-container-highest border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all inline-flex"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

