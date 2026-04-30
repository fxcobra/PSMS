"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createBatch, deleteBatch, listBatches, updateBatch } from "@/app/actions/batch";
import { listWarehouses } from "@/app/actions/warehouse";
import { AlertCircle, CheckCircle2, Layers, Pencil, Plus, Search, Trash2 } from "lucide-react";

type BatchRow = {
  id: string;
  code: string;
  name?: string | null;
  origin?: string | null;
  eta?: string | Date | null;
  expectedCount?: number | null;
  createdAt?: string | Date;
  _count?: { products?: number };
  statusSums?: Record<string, number>;
};

export default function BatchesPage() {
  const { isSidebarMinimized } = useConfig();
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [take] = useState(25);

  const [query, setQuery] = useState("");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createOrigin, setCreateOrigin] = useState("China Warehouse");
  const [createEta, setCreateEta] = useState("");
  const [createExpectedCount, setCreateExpectedCount] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);

  const [editing, setEditing] = useState<BatchRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editOrigin, setEditOrigin] = useState("");
  const [editEta, setEditEta] = useState("");
  const [editExpectedCount, setEditExpectedCount] = useState<string>("");
  const [editShippingCostGhs, setEditShippingCostGhs] = useState<string>("");
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string }>>([]);

  const [deleteTarget, setDeleteTarget] = useState<BatchRow | null>(null);

  const refresh = async (nextPage?: number) => {
    setIsLoading(true);
    setErrorText(null);
    const res = await listBatches({ page: nextPage ?? page, take });
    if (!res.success) {
      setErrorText(typeof res.error === "string" ? res.error : "Failed to load batches");
      setBatches([]);
      setIsLoading(false);
      return;
    }
    setBatches((res.data as any) || []);
    setTotal(Number((res as any).total || 0));
    setPage(Number((res as any).page || (nextPage ?? page)));
    setIsLoading(false);
  };

  useEffect(() => {
    refresh(1);
    (async () => {
      const r = await listWarehouses();
      if (!r.success) return;
      const list = ((r.data as any) || []).map((w: any) => ({ id: w.id, name: w.name }));
      setWarehouses(list);
      if (list.length > 0 && !createOrigin) setCreateOrigin(list[0].name);
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter((b) => {
      const hay = `${b.code} ${b.name || ""} ${b.origin || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [batches, query]);

  const totalQty = useMemo(() => batches.reduce((sum, b) => sum + Number(b._count?.products || 0), 0), [batches]);

  const batchStatusMeta = (b: BatchRow) => {
    const sums = b.statusSums || {};
    const inTransit = Number(sums.IN_TRANSIT || 0);
    const inHub = Number(sums.GHANA_HUB || 0);
    const inChina = Number(sums.CHINA_WAREHOUSE || 0);
    const inRma = Number(sums.RMA || 0);
    const sold = Number(sums.SOLD || 0);
    const label =
      inTransit > 0 ? "In Transit" : inHub > 0 ? "Ghana Hub" : inChina > 0 ? "China Warehouse" : inRma > 0 ? "RMA" : sold > 0 ? "Sold" : "Batch";
    const cls =
      label === "In Transit"
        ? "bg-secondary/10 text-secondary border-secondary/20"
        : label === "Ghana Hub"
          ? "bg-primary/10 text-primary border-primary/20"
          : label === "China Warehouse"
            ? "bg-white/5 text-white border-white/10"
            : label === "RMA"
              ? "bg-error/10 text-error border-error/20"
              : "bg-white/5 text-white border-white/10";
    return { label, cls, inTransit, inHub, inChina, inRma, sold };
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

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-32 px-6 md:px-10 max-w-[1800px] mx-auto relative overflow-hidden transition-all duration-500`}>
        <div className="relative z-10 space-y-10">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div className="space-y-3">
              <motion.span
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-primary text-[10px] font-black tracking-[0.3em] uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 inline-flex items-center gap-2"
              >
                <Layers className="h-4 w-4" />
                Batch Control
              </motion.span>
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="text-5xl md:text-6xl font-black tracking-tighter text-white leading-none"
              >
                Batches
              </motion.h1>
              <p className="text-on-surface-variant max-w-2xl text-lg font-light leading-relaxed">
                Track shipments and view inventory grouped by batch.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <div className="flex items-center gap-3 bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 w-full sm:w-[360px]">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="bg-transparent outline-none text-sm font-bold text-white w-full placeholder:text-on-surface-variant"
                  placeholder="Search by code, name, origin…"
                  type="text"
                />
              </div>
              <button
                onClick={() => {
                  setStatusText(null);
                  setErrorText(null);
                  setIsCreateOpen(true);
                }}
                className="px-6 py-4 bg-primary text-on-primary font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-lg hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2"
                type="button"
              >
                <Plus className="h-4 w-4" />
                Create Batch
              </button>
            </div>
          </header>

          <div className="bg-white/5 backdrop-blur-xl rounded-full px-8 py-4 flex items-center gap-4 border border-white/10 shadow-2xl w-fit">
            <Layers className="text-primary h-6 w-6" />
            <span className="text-sm font-black uppercase tracking-widest text-white">
              {batches.length} Batches • {totalQty} Units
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

          <section className="glass-card p-8 rounded-xl border border-white/5 inner-glow shadow-premium">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-bold text-on-surface-variant">
                Page {page} • {total} batches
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
                  onClick={() => {
                    const maxPage = Math.max(1, Math.ceil(total / take));
                    refresh(Math.min(maxPage, page + 1));
                  }}
                  disabled={page >= Math.max(1, Math.ceil(total / take)) || isLoading}
                  className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
            <div className="grid grid-cols-12 gap-4 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-4">
              <div className="col-span-3">Batch</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Origin</div>
              <div className="col-span-2">ETA</div>
              <div className="col-span-1">Items</div>
              <div className="col-span-1">Transit</div>
              <div className="col-span-1">Hub</div>
              <div className="col-span-1">Expected</div>
              <div className="col-span-1 text-right">Actions</div>
            </div>

            {isLoading ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <p className="text-on-surface-variant font-bold">Loading batches…</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <p className="text-on-surface-variant font-bold">No batches found.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((b, i) => (
                  (() => {
                    const meta = batchStatusMeta(b);
                    return (
                  <motion.div
                    key={b.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="grid grid-cols-12 gap-4 p-5 items-center rounded-2xl transition-all duration-300 bg-white/[0.02] border border-white/5 hover:bg-white/5"
                  >
                    <div className="col-span-3">
                      <Link href={`/batches/${b.id}`} className="font-black text-white hover:text-primary transition-colors">
                        {b.code}
                      </Link>
                      <div className="text-xs text-zinc-500 font-medium truncate">{b.name || "—"}</div>
                    </div>
                    <div className="col-span-2">
                      <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-bold text-white/80">{b.origin || "—"}</span>
                      <div className="text-[10px] text-zinc-500 font-bold mt-1">
                        Shipping: ₵ {Number((b as any).shippingCostGhs || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </div>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-bold text-white/80">{fmtDate(b.eta)}</span>
                    </div>
                    <div className="col-span-1">
                      <span className="text-xs font-black text-primary">{Number(b._count?.products || 0)}</span>
                    </div>
                    <div className="col-span-1">
                      <span className="text-xs font-black text-secondary">{meta.inTransit}</span>
                    </div>
                    <div className="col-span-1">
                      <span className="text-xs font-black text-white/80">{meta.inHub}</span>
                    </div>
                    <div className="col-span-1">
                      <span className="text-xs font-black text-white/80">{b.expectedCount ?? "—"}</span>
                    </div>
                    <div className="col-span-1 flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setStatusText(null);
                          setErrorText(null);
                          setEditing(b);
                          setEditName(String(b.name || ""));
                          setEditOrigin(String(b.origin || ""));
                          setEditEta(b.eta ? new Date(b.eta as any).toISOString().slice(0, 10) : "");
                          setEditExpectedCount(b.expectedCount != null ? String(b.expectedCount) : "");
                          setEditShippingCostGhs((b as any).shippingCostGhs != null ? String((b as any).shippingCostGhs) : "");
                        }}
                        className="p-2 text-zinc-600 hover:text-primary transition-colors hover:bg-white/5 rounded-lg"
                        type="button"
                        title="Edit"
                      >
                        <Pencil className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => {
                          setStatusText(null);
                          setErrorText(null);
                          setDeleteTarget(b);
                        }}
                        className="p-2 text-zinc-600 hover:text-error transition-colors hover:bg-white/5 rounded-lg"
                        type="button"
                        title="Delete"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </motion.div>
                    );
                  })()
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <AnimatePresence>
        {isCreateOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl"
            >
              <h2 className="text-2xl font-black text-white mb-2">Create Batch</h2>
              <p className="text-on-surface-variant text-sm mb-8">Creates a new batch record. Devices can be added from Inflow.</p>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name (optional)</label>
                  <input
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="text"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Origin</label>
                    <select
                      value={createOrigin}
                      onChange={(e) => setCreateOrigin(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.name}>
                          {w.name}
                        </option>
                      ))}
                      {warehouses.length === 0 ? <option value={createOrigin}>{createOrigin}</option> : null}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Expected Count (optional)</label>
                    <input
                      value={createExpectedCount}
                      onChange={(e) => setCreateExpectedCount(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                      type="number"
                      min={1}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Shipping Cost (GHS)</label>
                  <input
                    value={editShippingCostGhs}
                    onChange={(e) => setEditShippingCostGhs(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="number"
                    min={0}
                    step="0.01"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">ETA (optional)</label>
                  <input
                    value={createEta}
                    onChange={(e) => setCreateEta(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="date"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setIsCreateOpen(false)}
                    className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all"
                    type="button"
                    disabled={isSaving}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      setIsSaving(true);
                      setErrorText(null);
                      setStatusText(null);
                      const expectedCount = createExpectedCount.trim() ? Number(createExpectedCount) : undefined;
                      const eta = createEta ? new Date(createEta) : undefined;
                      const res = await createBatch({
                        name: createName.trim() || undefined,
                        origin: createOrigin.trim() || undefined,
                        expectedCount: Number.isFinite(expectedCount as any) ? (expectedCount as any) : undefined,
                        eta,
                      });
                      if (!res.success) {
                        setErrorText(typeof res.error === "string" ? res.error : "Failed to create batch");
                        setIsSaving(false);
                        return;
                      }
                      setCreateName("");
                      setCreateOrigin("China Warehouse");
                      setCreateExpectedCount("");
                      setCreateEta("");
                      setIsCreateOpen(false);
                      setStatusText("Batch created");
                      await refresh();
                      setIsSaving(false);
                    }}
                    disabled={isSaving}
                    className="flex-1 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                    type="button"
                  >
                    {isSaving ? "Creating…" : "Create"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl"
            >
              <h2 className="text-2xl font-black text-white mb-2">Edit Batch</h2>
              <p className="text-on-surface-variant text-sm mb-8">{editing.code}</p>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name (optional)</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="text"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Origin</label>
                    <select
                      value={editOrigin}
                      onChange={(e) => setEditOrigin(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.name}>
                          {w.name}
                        </option>
                      ))}
                      {warehouses.length === 0 ? <option value={editOrigin}>{editOrigin}</option> : null}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Expected Count (optional)</label>
                    <input
                      value={editExpectedCount}
                      onChange={(e) => setEditExpectedCount(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                      type="number"
                      min={1}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">ETA (optional)</label>
                  <input
                    value={editEta}
                    onChange={(e) => setEditEta(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="date"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setEditing(null)}
                    className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all"
                    type="button"
                    disabled={isSaving}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      if (!editing) return;
                      setIsSaving(true);
                      setErrorText(null);
                      setStatusText(null);
                      const expectedCount = editExpectedCount.trim() ? Number(editExpectedCount) : undefined;
                      const eta = editEta ? new Date(editEta) : undefined;
                      const shippingCostGhs = editShippingCostGhs.trim() ? Number(editShippingCostGhs) : undefined;
                      const res = await updateBatch({
                        id: editing.id,
                        name: editName.trim() || undefined,
                        origin: editOrigin.trim() || undefined,
                        eta,
                        expectedCount: Number.isFinite(expectedCount as any) ? (expectedCount as any) : undefined,
                        shippingCostGhs: Number.isFinite(shippingCostGhs as any) ? (shippingCostGhs as any) : undefined,
                      });
                      if (!res.success) {
                        setErrorText(typeof res.error === "string" ? res.error : "Failed to update batch");
                        setIsSaving(false);
                        return;
                      }
                      setEditing(null);
                      setStatusText("Batch updated");
                      await refresh();
                      setIsSaving(false);
                    }}
                    disabled={isSaving}
                    className="flex-1 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                    type="button"
                  >
                    {isSaving ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-error/30 relative shadow-2xl"
            >
              <h2 className="text-2xl font-black text-white mb-2">Delete Batch</h2>
              <p className="text-on-surface-variant text-sm mb-6">
                This will unlink products from the batch, then delete the batch record.
              </p>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-8">
                <p className="text-sm font-black text-white">{deleteTarget.code}</p>
                <p className="text-xs text-on-surface-variant">{deleteTarget.name || "—"}</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all"
                  type="button"
                  disabled={isSaving}
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (!deleteTarget) return;
                    setIsSaving(true);
                    setErrorText(null);
                    setStatusText(null);
                    const res = await deleteBatch(deleteTarget.id);
                    if (!res.success) {
                      setErrorText(typeof res.error === "string" ? res.error : "Failed to delete batch");
                      setIsSaving(false);
                      return;
                    }
                    setDeleteTarget(null);
                    setStatusText("Batch deleted");
                    await refresh();
                    setIsSaving(false);
                  }}
                  disabled={isSaving}
                  className="flex-1 py-4 rounded-2xl bg-error text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-error/20 hover:brightness-110 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                  type="button"
                >
                  {isSaving ? "Deleting…" : "Delete"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
