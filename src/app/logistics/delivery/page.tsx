"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { createDeliveryOption, deleteDeliveryOption, listDeliveryOptions, updateDeliveryOption } from "@/app/actions/delivery";
import { DeliveryFeeMode, DeliveryType } from "@prisma/client";
import { AlertCircle, CheckCircle2, Plus, Search, Truck, Pencil, Trash2 } from "lucide-react";

type DeliveryRow = {
  id: string;
  name: string;
  type: DeliveryType;
  fee: number;
  feeMode: DeliveryFeeMode;
  timeframe: string | null;
  isActive: boolean;
  createdAt?: string | Date;
};

export default function DeliveryPricesPage() {
  const { isSidebarMinimized } = useConfig();
  const [items, setItems] = useState<DeliveryRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createType, setCreateType] = useState<DeliveryType>(DeliveryType.DELIVERY);
  const [createFee, setCreateFee] = useState<string>("0");
  const [createFeeMode, setCreateFeeMode] = useState<DeliveryFeeMode>(DeliveryFeeMode.PER_ORDER);
  const [createTimeframe, setCreateTimeframe] = useState("");
  const [createActive, setCreateActive] = useState(true);

  const [editing, setEditing] = useState<DeliveryRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<DeliveryType>(DeliveryType.DELIVERY);
  const [editFee, setEditFee] = useState<string>("0");
  const [editFeeMode, setEditFeeMode] = useState<DeliveryFeeMode>(DeliveryFeeMode.PER_ORDER);
  const [editTimeframe, setEditTimeframe] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<DeliveryRow | null>(null);

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    const res = await listDeliveryOptions({ includeInactive });
    if (!res.success) {
      setItems([]);
      setIsLoading(false);
      setErrorText(typeof res.error === "string" ? res.error : "Failed to load delivery options");
      return;
    }
    setItems((res.data as any) || []);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, [includeInactive]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => `${i.name} ${i.type} ${i.timeframe || ""}`.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`transition-all duration-500 ${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-28 px-8 pb-12`}>
        <div className="max-w-[1800px] mx-auto space-y-10">
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <motion.span
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-primary text-[10px] font-black tracking-[0.3em] uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 inline-flex items-center gap-2"
              >
                <Truck className="h-4 w-4" />
                Logistics
              </motion.span>
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="text-4xl md:text-6xl font-black tracking-tighter text-white"
              >
                Delivery Prices
              </motion.h1>
              <p className="text-on-surface-variant max-w-2xl text-lg font-light">Configure delivery and pickup options (GHS).</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <div className="flex items-center gap-3 bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 w-full sm:w-[360px]">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="bg-transparent outline-none text-sm font-bold text-white w-full placeholder:text-on-surface-variant"
                  placeholder="Search options..."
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
                Add Option
              </button>
            </div>
          </header>

          <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
            <div className="bg-white/5 backdrop-blur-xl rounded-full px-8 py-4 flex items-center gap-4 border border-white/10 shadow-2xl w-fit">
              <Truck className="text-primary h-6 w-6" />
              <span className="text-sm font-black uppercase tracking-widest text-white">{items.length} Options</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Show inactive</span>
              <button
                onClick={() => setIncludeInactive((v) => !v)}
                className={`w-12 h-7 rounded-full p-1 transition-all ${includeInactive ? "bg-primary" : "bg-white/10"}`}
                type="button"
              >
                <div className={`w-5 h-5 bg-white rounded-full transition-transform ${includeInactive ? "translate-x-5" : "translate-x-0"}`} />
              </button>
            </div>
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

          <section className="glass-card rounded-[2rem] p-8 border border-white/5 shadow-premium">
            <div className="grid grid-cols-12 gap-4 px-4 text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] mb-4">
              <div className="col-span-4">Name</div>
              <div className="col-span-2">Type</div>
              <div className="col-span-2">Fee (GHS)</div>
              <div className="col-span-3">Timeframe</div>
              <div className="col-span-1 text-right">Actions</div>
            </div>

            {isLoading ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <p className="text-on-surface-variant font-bold">Loading…</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <p className="text-on-surface-variant font-bold">No options found.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((o, i) => (
                  <motion.div
                    key={o.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.02 }}
                    className="grid grid-cols-12 gap-4 p-5 items-center rounded-2xl transition-all duration-300 bg-white/[0.02] border border-white/5 hover:bg-white/5"
                  >
                    <div className="col-span-4">
                      <p className="font-black text-white">{o.name}</p>
                      <p className="text-xs text-on-surface-variant font-bold">{o.isActive ? "Active" : "Inactive"}</p>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-black text-white/80">{o.type}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-black text-primary">
                        ₵ {Number(o.fee).toLocaleString()}{o.feeMode === DeliveryFeeMode.PER_DEVICE ? " / device" : ""}
                      </span>
                    </div>
                    <div className="col-span-3">
                      <span className="text-xs font-bold text-white/80">{o.timeframe || "—"}</span>
                    </div>
                    <div className="col-span-1 flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setStatusText(null);
                          setErrorText(null);
                          setEditing(o);
                          setEditName(o.name);
                          setEditType(o.type);
                          setEditFee(String(o.fee));
                          setEditFeeMode(o.feeMode || DeliveryFeeMode.PER_ORDER);
                          setEditTimeframe(o.timeframe || "");
                          setEditActive(o.isActive);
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
                          setDeleteTarget(o);
                        }}
                        className="p-2 text-zinc-600 hover:text-error transition-colors hover:bg-white/5 rounded-lg"
                        type="button"
                        title="Delete"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <AnimatePresence>
        {isCreateOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 10 }} className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl">
              <h2 className="text-2xl font-black text-white mb-2">Add Delivery Option</h2>
              <p className="text-on-surface-variant text-sm mb-8">These options show up at checkout.</p>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name</label>
                  <input value={createName} onChange={(e) => setCreateName(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="text" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Type</label>
                    <select value={createType} onChange={(e) => setCreateType(e.target.value as DeliveryType)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                      <option value={DeliveryType.DELIVERY}>DELIVERY</option>
                      <option value={DeliveryType.PICKUP}>PICKUP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Fee (GHS)</label>
                    <input value={createFee} onChange={(e) => setCreateFee(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="number" min={0} step="1" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Fee Mode</label>
                  <select
                    value={createFeeMode}
                    onChange={(e) => setCreateFeeMode(e.target.value as DeliveryFeeMode)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value={DeliveryFeeMode.PER_ORDER}>Per checkout</option>
                    <option value={DeliveryFeeMode.PER_DEVICE}>Per device</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Timeframe (optional)</label>
                  <input value={createTimeframe} onChange={(e) => setCreateTimeframe(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="text" placeholder="e.g. 1-2 days / Same day" />
                </div>

                <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-5 py-4">
                  <div>
                    <p className="text-white font-bold text-sm">Active</p>
                    <p className="text-on-surface-variant text-xs">Inactive options don’t show at checkout.</p>
                  </div>
                  <button onClick={() => setCreateActive((v) => !v)} className={`w-12 h-7 rounded-full p-1 transition-all ${createActive ? "bg-primary" : "bg-white/10"}`} type="button">
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${createActive ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setIsCreateOpen(false)} className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all" type="button" disabled={isSaving}>
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      setIsSaving(true);
                      setErrorText(null);
                      setStatusText(null);
                      const fee = Number(createFee || 0);
                      const res = await createDeliveryOption({
                        name: createName.trim(),
                        type: createType,
                        fee: Number.isFinite(fee) ? fee : 0,
                        feeMode: createFeeMode,
                        timeframe: createTimeframe.trim() || undefined,
                        isActive: createActive,
                      });
                      if (!res.success) {
                        setErrorText(typeof res.error === "string" ? res.error : "Failed to create option");
                        setIsSaving(false);
                        return;
                      }
                      setCreateName("");
                      setCreateType(DeliveryType.DELIVERY);
                      setCreateFee("0");
                      setCreateFeeMode(DeliveryFeeMode.PER_ORDER);
                      setCreateTimeframe("");
                      setCreateActive(true);
                      setIsCreateOpen(false);
                      setStatusText("Delivery option created");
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
        {editing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 10 }} className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl">
              <h2 className="text-2xl font-black text-white mb-2">Edit Delivery Option</h2>
              <p className="text-on-surface-variant text-sm mb-8">{editing.name}</p>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name</label>
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="text" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Type</label>
                    <select value={editType} onChange={(e) => setEditType(e.target.value as DeliveryType)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                      <option value={DeliveryType.DELIVERY}>DELIVERY</option>
                      <option value={DeliveryType.PICKUP}>PICKUP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Fee (GHS)</label>
                    <input value={editFee} onChange={(e) => setEditFee(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="number" min={0} step="1" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Fee Mode</label>
                  <select
                    value={editFeeMode}
                    onChange={(e) => setEditFeeMode(e.target.value as DeliveryFeeMode)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value={DeliveryFeeMode.PER_ORDER}>Per checkout</option>
                    <option value={DeliveryFeeMode.PER_DEVICE}>Per device</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Timeframe (optional)</label>
                  <input value={editTimeframe} onChange={(e) => setEditTimeframe(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="text" />
                </div>

                <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-5 py-4">
                  <div>
                    <p className="text-white font-bold text-sm">Active</p>
                    <p className="text-on-surface-variant text-xs">Inactive options don’t show at checkout.</p>
                  </div>
                  <button onClick={() => setEditActive((v) => !v)} className={`w-12 h-7 rounded-full p-1 transition-all ${editActive ? "bg-primary" : "bg-white/10"}`} type="button">
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${editActive ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setEditing(null)} className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all" type="button" disabled={isSaving}>
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      if (!editing) return;
                      setIsSaving(true);
                      setErrorText(null);
                      setStatusText(null);
                      const fee = Number(editFee || 0);
                      const res = await updateDeliveryOption({
                        id: editing.id,
                        name: editName.trim(),
                        type: editType,
                        fee: Number.isFinite(fee) ? fee : 0,
                        feeMode: editFeeMode,
                        timeframe: editTimeframe.trim(),
                        isActive: editActive,
                      });
                      if (!res.success) {
                        setErrorText(typeof res.error === "string" ? res.error : "Failed to update option");
                        setIsSaving(false);
                        return;
                      }
                      setEditing(null);
                      setStatusText("Delivery option updated");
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
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-lg flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 10 }} className="w-full max-w-xl bg-surface-container rounded-xl p-6 md:p-8 border border-error/30 relative shadow-2xl">
              <h2 className="text-2xl font-black text-white mb-2">Delete Delivery Option</h2>
              <p className="text-on-surface-variant text-sm mb-6">This cannot be undone.</p>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-8">
                <p className="text-sm font-black text-white">{deleteTarget.name}</p>
                <p className="text-xs text-on-surface-variant">₵ {Number(deleteTarget.fee).toLocaleString()} • {deleteTarget.type}</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setDeleteTarget(null)} className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all" type="button" disabled={isSaving}>
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (!deleteTarget) return;
                    setIsSaving(true);
                    setErrorText(null);
                    setStatusText(null);
                    const res = await deleteDeliveryOption(deleteTarget.id);
                    if (!res.success) {
                      setErrorText(typeof res.error === "string" ? res.error : "Failed to delete option");
                      setIsSaving(false);
                      return;
                    }
                    setDeleteTarget(null);
                    setStatusText("Delivery option deleted");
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
