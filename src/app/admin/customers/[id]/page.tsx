"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, RefreshCcw, UserRound } from "lucide-react";
import { getCustomerLedger } from "@/app/actions/customers";

function money(v: any) {
  const n = Number(v || 0);
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function CustomerLedgerPage() {
  const { isSidebarMinimized } = useConfig();
  const params = useParams();
  const id = (params as any).id as string;
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    const r = await getCustomerLedger(id);
    if (!r.success) {
      setData(null);
      setErrorText(typeof r.error === "string" ? r.error : "Failed to load ledger");
      setIsLoading(false);
      return;
    }
    setData(r.data as any);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, [id]);

  const customer = data?.customer;
  const ledger = (data?.ledger || []) as any[];

  const summary = useMemo(() => {
    const debit = Number(data?.totals?.debit || 0);
    const credit = Number(data?.totals?.credit || 0);
    const balance = Number(data?.balance || 0);
    return { debit, credit, balance };
  }, [data]);

  const ledgerRows = useMemo(() => {
    const arr = Array.isArray(ledger) ? ledger.slice() : [];
    const asc = arr.slice().reverse();
    let running = 0;
    const withRunning = asc.map((l) => {
      const debit = Number(l.debit || 0);
      const credit = Number(l.credit || 0);
      running += debit - credit;
      return { ...l, debit, credit, running };
    });
    return withRunning.reverse();
  }, [ledger]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="space-y-3">
              <Link href="/admin/customers" className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-on-surface-variant hover:text-white transition-colors">
                <ArrowLeft className="h-4 w-4" />
                Back to Customers
              </Link>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">Customer Ledger</h1>
              <p className="text-on-surface-variant text-lg font-light">{customer ? customer.name || customer.email || customer.id : "—"}</p>
            </div>
            <button
              onClick={refresh}
              disabled={isLoading}
              className="px-6 py-3 bg-surface-container-highest border border-white/10 rounded-full text-sm font-bold hover:bg-white/10 transition-all disabled:opacity-60 inline-flex items-center gap-2"
              type="button"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
          </header>

          {errorText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
              <AlertCircle className="h-5 w-5 text-error mt-0.5" />
              <p className="text-sm text-error font-semibold">{errorText}</p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section className="lg:col-span-4 glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-white/10 flex items-center justify-center text-primary">
                  <UserRound className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-white font-black truncate">{customer?.name || "—"}</p>
                  <p className="text-xs text-on-surface-variant font-bold truncate">{customer?.email || "—"}</p>
                </div>
              </div>
              <div className="text-xs text-on-surface-variant font-bold">Phone: <span className="text-white/90">{customer?.phone || "—"}</span></div>
              <div className="text-xs text-on-surface-variant font-bold">Customer ID: <span className="text-white/90 font-mono">{customer?.id || "—"}</span></div>

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/5">
                <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                  <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Debits</p>
                  <p className="text-lg font-black text-white">₵ {money(summary.debit)}</p>
                </div>
                <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                  <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Credits</p>
                  <p className="text-lg font-black text-primary">₵ {money(summary.credit)}</p>
                </div>
                <div className="p-4 bg-surface-container/50 rounded-2xl border border-white/5">
                  <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1">Balance</p>
                  <p className="text-lg font-black text-secondary">₵ {money(summary.balance)}</p>
                </div>
              </div>
            </section>

            <section className="lg:col-span-8 glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Ledger</p>
                  <p className="text-xs text-on-surface-variant font-bold mt-1">Orders are debits; paid orders are credited automatically.</p>
                </div>
                <div className="text-xs font-black text-white/80">{ledger.length} entries</div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-[1050px] w-full border-collapse">
                  <thead>
                    <tr className="bg-white/5 border-b border-white/10">
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Date</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Ref</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Status</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Description</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Debit</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Credit</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Outstanding</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {isLoading ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                          Loading…
                        </td>
                      </tr>
                    ) : ledger.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                          No ledger entries.
                        </td>
                      </tr>
                    ) : (
                      ledgerRows.map((l) => (
                        <tr key={l.ref} className="hover:bg-white/5 transition-colors">
                          <td className="px-4 py-4 text-sm text-white/90">{new Date(l.date).toLocaleString()}</td>
                          <td className="px-4 py-4 text-[11px] font-mono text-on-surface-variant">{l.ref}</td>
                          <td className="px-4 py-4 text-sm font-black text-white/90">{l.status}</td>
                          <td className="px-4 py-4 text-sm text-white/90">{l.description}</td>
                          <td className="px-4 py-4 text-right text-sm font-black text-white">₵ {money(l.debit)}</td>
                          <td className="px-4 py-4 text-right text-sm font-black text-primary">₵ {money(l.credit)}</td>
                          <td className="px-4 py-4 text-right text-sm font-black text-secondary">₵ {money(l.running)}</td>
                          <td className="px-4 py-4 text-right">
                            <Link
                              href={`/orders/receipt/${l.ref}`}
                              className="px-4 py-2 rounded-full bg-surface-container-highest border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all inline-flex"
                            >
                              Receipt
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
        </div>
      </main>
    </div>
  );
}
