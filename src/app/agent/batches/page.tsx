"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Layers, Search, AlertCircle } from "lucide-react";
import { listBatches } from "@/app/actions/batch";

type BatchRow = {
  id: string;
  code: string;
  name?: string | null;
  origin?: string | null;
  eta?: string | Date | null;
  createdAt?: string | Date | null;
  _count?: { products?: number };
  statusSums?: Record<string, number>;
  inTransitAt?: string | Date | null;
  receivedAt?: string | Date | null;
};

export default function AgentBatchesPage() {
  const { isSidebarMinimized } = useConfig();
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    const res = await listBatches({ page: 1, take: 50 });
    if (!res.success) {
      setErrorText(typeof res.error === "string" ? res.error : "Failed to load batches");
      setBatches([]);
      setIsLoading(false);
      return;
    }
    setBatches((res.data as any) || []);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter((b) => `${b.code} ${b.name || ""} ${b.origin || ""}`.toLowerCase().includes(q));
  }, [batches, query]);

  const meta = (b: BatchRow) => {
    const sums = b.statusSums || {};
    const inTransit = Number((sums as any).IN_TRANSIT || 0);
    const inHub = Number((sums as any).GHANA_HUB || 0);
    const sold = Number((sums as any).SOLD || 0);
    const label = inTransit > 0 ? "In Transit" : inHub > 0 ? "Ghana Hub" : sold > 0 ? "Sold" : "Batch";
    const cls =
      label === "In Transit"
        ? "bg-secondary/10 text-secondary border-secondary/20"
        : label === "Ghana Hub"
          ? "bg-primary/10 text-primary border-primary/20"
          : "bg-white/5 text-white border-white/10";
    return { label, cls, inTransit, inHub, sold };
  };

  const fmtDate = (d?: string | Date | null) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleDateString();
    } catch {
      return "—";
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div className="space-y-3">
              <span className="text-primary text-[10px] font-black tracking-[0.3em] uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 inline-flex items-center gap-2">
                <Layers className="h-4 w-4" />
                Agent View
              </span>
              <h1 className="text-5xl font-black tracking-tighter text-white leading-none">Batches</h1>
              <p className="text-on-surface-variant max-w-2xl text-lg font-light leading-relaxed">View received/transit batches without cost details.</p>
            </div>

            <div className="flex items-center gap-3 bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 w-full md:w-[420px]">
              <Search className="h-4 w-4 text-on-surface-variant" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="bg-transparent outline-none text-sm font-bold text-white w-full placeholder:text-on-surface-variant"
                placeholder="Search by code, name, origin…"
                type="text"
              />
            </div>
          </header>

          {errorText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
              <AlertCircle className="h-5 w-5 text-error mt-0.5" />
              <p className="text-sm text-error font-semibold">{errorText}</p>
            </div>
          ) : null}

          <section className="glass-card p-8 rounded-xl border border-white/5 inner-glow shadow-premium">
            {isLoading ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <p className="text-on-surface-variant font-bold">Loading…</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <p className="text-on-surface-variant font-bold">No batches found.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((b) => {
                  const m = meta(b);
                  return (
                    <Link
                      key={b.id}
                      href={`/agent/batches/${b.id}`}
                      className="grid grid-cols-12 gap-4 p-5 items-center rounded-2xl transition-all duration-300 bg-white/[0.02] border border-white/5 hover:bg-white/5"
                    >
                      <div className="col-span-4 min-w-0">
                        <p className="text-white font-black truncate">{b.code}</p>
                        <p className="text-xs text-on-surface-variant truncate">{b.name || "—"}</p>
                      </div>
                      <div className="col-span-2">
                        <span className={`inline-flex items-center px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest ${m.cls}`}>
                          {m.label}
                        </span>
                      </div>
                      <div className="col-span-2 text-sm text-white/90">{b.origin || "—"}</div>
                      <div className="col-span-1 text-sm font-black text-white">{Number(b._count?.products || 0).toLocaleString()}</div>
                      <div className="col-span-1 text-sm text-white/90">{fmtDate(b.inTransitAt)}</div>
                      <div className="col-span-1 text-sm text-white/90">{fmtDate(b.receivedAt)}</div>
                      <div className="col-span-1 text-sm text-white/70">{fmtDate(b.createdAt)}</div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

