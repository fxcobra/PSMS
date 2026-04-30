"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion, AnimatePresence } from "framer-motion";
import { searchInventory } from "@/app/actions/search";
import { deleteProductAdmin, updateProductAdmin } from "@/app/actions/productAdmin";
import { listWarehouses } from "@/app/actions/warehouse";
import { InventoryStatus } from "@prisma/client";
import { 
  Search, 
  Download, 
  Smartphone, 
  CheckCircle2, 
  ChevronRight,
  Globe,
  RefreshCcw,
  Eye,
  Pencil,
  Trash2,
  X
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

type SearchProduct = {
  id: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  specs?: string | null;
  identifier: string | null;
  price: number;
  grade?: string | null;
  status: InventoryStatus;
  quantity?: number | null;
  location?: string | null;
  image: string | null;
  isActive?: boolean | null;
  batchId?: string | null;
  batch?: { code?: string | null; name?: string | null } | null;
};

export default function GlobalInventorySearch() {
  const { systemName, isSidebarMinimized } = useConfig();
  const { data: session } = useSession();
  const isManager = (session?.user as any)?.role === "MANAGER";
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchProduct[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<InventoryStatus | "ALL">("ALL");
  const [showDisabled, setShowDisabled] = useState(false);
  const [page, setPage] = useState(1);
  const [take] = useState(25);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [opStatus, setOpStatus] = useState<string | null>(null);
  const [opError, setOpError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SearchProduct | null>(null);
  const [editName, setEditName] = useState("");
  const [editIdentifier, setEditIdentifier] = useState("");
  const [editStatus, setEditStatus] = useState<InventoryStatus>(InventoryStatus.IN_TRANSIT);
  const [editQty, setEditQty] = useState<string>("1");
  const [editPrice, setEditPrice] = useState<string>("0");
  const [editLocation, setEditLocation] = useState("");
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string }>>([]);
  const [isSaving, setIsSaving] = useState(false);

  const execute = async (input?: { query?: string; page?: number }) => {
    setIsSearching(true);
    setError(null);
    const r = await searchInventory({
      query: (input?.query ?? query).trim() || undefined,
      status:
        statusFilter === "ALL"
          ? isManager
            ? [InventoryStatus.CHINA_WAREHOUSE, InventoryStatus.IN_TRANSIT, InventoryStatus.GHANA_HUB, InventoryStatus.RMA]
            : [InventoryStatus.IN_TRANSIT, InventoryStatus.GHANA_HUB, InventoryStatus.RMA]
          : [isManager ? statusFilter : statusFilter === InventoryStatus.CHINA_WAREHOUSE ? InventoryStatus.IN_TRANSIT : statusFilter],
      take,
      page: input?.page ?? page,
      includeInactive: showDisabled,
    });
    setIsSearching(false);

    if (!r.success) {
      setResults([]);
      setTotal(0);
      setError(typeof r.error === "string" ? r.error : "Search failed");
      return;
    }

    setResults(r.data as SearchProduct[]);
    setTotal(Number((r as any).total || 0));
    setPage(Number((r as any).page || (input?.page ?? page) || 1));
    setSelectedIds(new Set());
  };

  useEffect(() => {
    setPage(1);
    execute({ query: "", page: 1 });
  }, [statusFilter, showDisabled]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await listWarehouses();
      if (!mounted) return;
      if (!r.success) {
        setWarehouses([]);
        return;
      }
      const list = ((r.data as any) || []).map((w: any) => ({ id: w.id, name: w.name }));
      setWarehouses(list);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const exportCsv = () => {
    const headers = ["id", "name", "brand", "category", "identifier", "status", "grade", "quantity", "price", "batchCode", "location"];
    const esc = (v: any) => {
      const s = String(v ?? "");
      if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
      return s;
    };
    const lines = [
      headers.join(","),
      ...results.map((p) =>
        [
          p.id,
          p.name,
          p.brand,
          p.category,
          p.identifier,
          p.status,
          p.grade,
          p.quantity,
          p.price,
          p.batch?.code,
          p.location,
        ]
          .map(esc)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([lines], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-search-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const statusChip = (s: InventoryStatus) => {
    if (s === InventoryStatus.GHANA_HUB) return "bg-primary/20 text-primary border-primary/30";
    if (s === InventoryStatus.IN_TRANSIT) return "bg-secondary/20 text-secondary border-secondary/30";
    if (s === InventoryStatus.RMA) return "bg-error/20 text-error border-error/30";
    if (s === InventoryStatus.SOLD) return "bg-white/10 text-white border-white/10";
    return "bg-white/10 text-white border-white/10";
  };

  const progressLabel = (s: InventoryStatus) => {
    if (s === InventoryStatus.GHANA_HUB) return "AVAILABLE";
    if (s === InventoryStatus.IN_TRANSIT) return "IN TRANSIT";
    if (s === InventoryStatus.CHINA_WAREHOUSE) return "CHINA";
    if (s === InventoryStatus.RMA) return "RMA";
    return "SOLD";
  };

  const progressWidth = (s: InventoryStatus) => {
    if (s === InventoryStatus.GHANA_HUB) return "100%";
    if (s === InventoryStatus.IN_TRANSIT) return "50%";
    if (s === InventoryStatus.CHINA_WAREHOUSE) return "25%";
    return "10%";
  };

  const openEdit = (p: SearchProduct) => {
    setOpStatus(null);
    setOpError(null);
    setEditing(p);
    setEditName(p.name || "");
    setEditIdentifier(p.identifier || "");
    setEditStatus(p.status);
    setEditQty(String(p.quantity ?? 1));
    setEditPrice(String(p.price ?? 0));
    setEditLocation(p.location || "");
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-32 px-6 md:px-10 w-full space-y-10 relative overflow-hidden transition-all duration-500`}>
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-primary/10 blur-[120px] rounded-full" />
          <div className="absolute bottom-[-10%] left-[-5%] w-[400px] h-[400px] bg-secondary/10 blur-[100px] rounded-full" />
        </div>

        <div className="relative z-10">
          {/* Header Section */}
          <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div>
              <motion.h1 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-5xl md:text-6xl font-black font-headline tracking-tighter text-white mb-4"
              >
                Inventory <span className="text-secondary italic">Core</span>
              </motion.h1>
              <p className="text-on-surface-variant max-w-xl text-lg font-light leading-relaxed">
                Global search engine for SKU tracking, asset allocation, and real-time stock orchestration across Lumina nodes.
              </p>
            </div>
            <button
              onClick={exportCsv}
              disabled={results.length === 0}
              className="flex items-center gap-3 bg-surface-container-high hover:bg-surface-container-highest text-primary border border-primary/20 px-8 py-4 rounded-full transition-all shadow-lg shadow-primary/5 group disabled:opacity-60"
              type="button"
            >
              <Download className="h-5 w-5 group-hover:translate-y-1 transition-transform" />
              <span className="font-bold text-sm uppercase tracking-widest">Quick Export</span>
            </button>
          </header>

          {/* Search & Filters Bento */}
          <section className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-12">
            <div className="lg:col-span-4 glass-card rounded-xl p-8 inner-glow border border-white/5 shadow-premium">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex-1 relative group">
                  <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-primary h-6 w-6 group-focus-within:scale-110 transition-transform" />
                  <input 
                    className="w-full bg-surface-container-low border border-white/5 rounded-2xl py-5 pl-16 pr-8 text-xl focus:ring-2 focus:ring-primary/30 transition-all outline-none placeholder:text-zinc-600 text-white font-medium" 
                    placeholder="Search by Brand, Model, Specs, IMEI/Identifier, Batch..." 
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <button onClick={() => execute()} className="bg-primary text-on-primary font-black uppercase tracking-[0.2em] px-12 py-5 rounded-2xl hover:brightness-110 transition-all shadow-xl shadow-primary/20 text-xs disabled:opacity-60" disabled={isSearching} type="button">
                  {isSearching ? "Searching..." : "Execute Search"}
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="bg-surface-container-low/50 backdrop-blur-md rounded-2xl p-5 flex flex-col gap-2 border border-white/5 group hover:border-primary/20 transition-all">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] px-2">Status</label>
              <div className="flex items-center justify-between gap-3 px-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="w-full bg-transparent text-on-surface font-bold text-sm outline-none"
                >
                  <option value="ALL">All Active</option>
                  {isManager ? <option value={InventoryStatus.CHINA_WAREHOUSE}>CHINA_WAREHOUSE</option> : null}
                  <option value={InventoryStatus.IN_TRANSIT}>IN_TRANSIT</option>
                  <option value={InventoryStatus.GHANA_HUB}>GHANA_HUB</option>
                  <option value={InventoryStatus.RMA}>RMA</option>
                  <option value={InventoryStatus.SOLD}>SOLD</option>
                </select>
                <ChevronRight className="h-4 w-4 text-on-surface-variant group-hover:rotate-90 transition-transform" />
              </div>
            </div>
            <div className="bg-surface-container-low/50 backdrop-blur-md rounded-2xl p-5 flex flex-col gap-2 border border-white/5">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] px-2">Show Disabled</label>
              <div className="flex items-center justify-between gap-3 px-2">
                <span className="text-on-surface font-bold text-sm">{showDisabled ? "Yes" : "No"}</span>
                <button
                  onClick={() => setShowDisabled((v) => !v)}
                  className={`w-12 h-7 rounded-full p-1 transition-all ${showDisabled ? "bg-primary" : "bg-white/10"}`}
                  type="button"
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${showDisabled ? "translate-x-5" : "translate-x-0"}`} />
                </button>
              </div>
            </div>
            <div className="bg-surface-container-low/50 backdrop-blur-md rounded-2xl p-5 flex flex-col gap-2 border border-white/5">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] px-2">Results</label>
              <div className="flex items-center justify-between px-2">
                <span className="text-on-surface font-bold text-sm">{results.length}</span>
                <span className="text-on-surface-variant font-bold text-xs uppercase tracking-widest">items</span>
              </div>
            </div>
            <div className="bg-surface-container-low/50 backdrop-blur-md rounded-2xl p-5 flex flex-col gap-2 border border-white/5">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] px-2">Hint</label>
              <div className="px-2">
                <span className="text-on-surface-variant font-bold text-xs">Try IMEI/Identifier or batch code.</span>
              </div>
            </div>
            <div className="bg-surface-container-low/50 backdrop-blur-md rounded-2xl p-5 flex flex-col gap-2 border border-white/5">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em] px-2">Actions</label>
              <div className="px-2">
                <button
                  onClick={() => {
                    setQuery("");
                    execute({ query: "" });
                  }}
                  className="w-full py-2 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-xs uppercase tracking-widest hover:bg-white/10 transition-all"
                  type="button"
                  disabled={isSearching}
                >
                  Reset
                </button>
              </div>
            </div>
          </section>

          {/* Results Grid */}
          {opError ? (
            <div className="mb-6 bg-error/10 border border-error/20 rounded-2xl p-5">
              <p className="text-sm font-bold text-error">{opError}</p>
            </div>
          ) : null}
          {opStatus ? (
            <div className="mb-6 bg-primary/10 border border-primary/20 rounded-2xl p-5 flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <p className="text-sm font-bold text-primary">{opStatus}</p>
            </div>
          ) : null}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div className="text-xs font-bold text-on-surface-variant">
              Page {page} • {total} items
            </div>
            <div className="flex gap-2 flex-wrap justify-end">
              <button
                onClick={async () => {
                  if (selectedIds.size === 0) return;
                  const ok = window.confirm(`Delete ${selectedIds.size} product(s)? This cannot be undone.`);
                  if (!ok) return;
                  setOpError(null);
                  setOpStatus(null);
                  for (const id of Array.from(selectedIds)) {
                    const r = await deleteProductAdmin(id);
                    if (!r.success) {
                      setOpError(typeof r.error === "string" ? r.error : "Failed to delete");
                      return;
                    }
                  }
                  setOpStatus("Selected products deleted");
                  await execute();
                }}
                disabled={selectedIds.size === 0}
                className="px-5 py-3 rounded-xl bg-error/15 border border-error/25 text-error font-black uppercase tracking-widest text-[10px] hover:bg-error/20 transition-all disabled:opacity-60"
                type="button"
              >
                Delete Selected
              </button>
              <button
                onClick={async () => {
                  if (selectedIds.size === 0) return;
                  setOpError(null);
                  setOpStatus(null);
                  for (const id of Array.from(selectedIds)) {
                    const r = await updateProductAdmin({ id, isActive: false });
                    if (!r.success) {
                      setOpError(typeof r.error === "string" ? r.error : "Failed to disable");
                      return;
                    }
                  }
                  setOpStatus("Selected products disabled");
                  await execute();
                }}
                disabled={selectedIds.size === 0}
                className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all disabled:opacity-60"
                type="button"
              >
                Disable Selected
              </button>
              <button
                onClick={async () => {
                  const next = Math.max(1, page - 1);
                  if (next === page) return;
                  await execute({ page: next });
                }}
                disabled={page <= 1 || isSearching}
                className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all disabled:opacity-60"
                type="button"
              >
                Prev
              </button>
              <button
                onClick={async () => {
                  const maxPage = Math.max(1, Math.ceil(total / take));
                  const next = Math.min(maxPage, page + 1);
                  if (next === page) return;
                  await execute({ page: next });
                }}
                disabled={page >= Math.max(1, Math.ceil(total / take)) || isSearching}
                className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all disabled:opacity-60"
                type="button"
              >
                Next
              </button>
            </div>
          </div>

          <div className="glass-card rounded-2xl border border-white/5 overflow-hidden shadow-premium inner-glow">
            <div className="overflow-auto">
              <table className="min-w-[980px] w-full">
                <thead className="bg-white/5">
                  <tr className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">
                    <th className="text-left px-6 py-4 w-12">
                      <input
                        type="checkbox"
                        checked={results.length > 0 && results.every((p) => selectedIds.has(p.id))}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSelectedIds(() => {
                            if (!checked) return new Set();
                            return new Set(results.map((p) => p.id));
                          });
                        }}
                      />
                    </th>
                    <th className="text-left px-6 py-4">Product</th>
                    <th className="text-left px-6 py-4">IMEI/ID</th>
                    <th className="text-left px-6 py-4">Active</th>
                    <th className="text-left px-6 py-4">Status</th>
                    <th className="text-left px-6 py-4">Qty</th>
                    <th className="text-left px-6 py-4">Batch</th>
                    <th className="text-left px-6 py-4">Warehouse</th>
                    <th className="text-right px-6 py-4">Price</th>
                    <th className="text-right px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {results.map((p, i) => (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-6 py-5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(p.id)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              if (checked) next.add(p.id);
                              else next.delete(p.id);
                              return next;
                            });
                          }}
                        />
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-surface-container-low border border-white/5 overflow-hidden flex items-center justify-center flex-shrink-0">
                            {p.image ? (
                              <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <Smartphone className="h-6 w-6 text-on-surface-variant" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-white font-black truncate">{p.name}</p>
                            <p className="text-xs text-on-surface-variant font-bold truncate">
                              {(p.brand || "—") + (p.category ? ` • ${p.category}` : "")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-xs text-on-surface-variant font-mono font-bold">{p.identifier || "—"}</span>
                      </td>
                      <td className="px-6 py-5">
                        <button
                          onClick={async () => {
                            setOpError(null);
                            setOpStatus(null);
                            const r = await updateProductAdmin({ id: p.id, isActive: !(p.isActive ?? true) });
                            if (!r.success) {
                              setOpError(typeof r.error === "string" ? r.error : "Failed to update");
                              return;
                            }
                            setOpStatus("Product updated");
                            await execute();
                          }}
                          className={`px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${
                            p.isActive === false ? "bg-error/10 text-error border-error/20" : "bg-primary/10 text-primary border-primary/20"
                          }`}
                          type="button"
                        >
                          {p.isActive === false ? "Disabled" : "Active"}
                        </button>
                      </td>
                      <td className="px-6 py-5">
                        <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${statusChip(p.status)}`}>
                          {p.status}
                        </span>
                        <div className="w-32 bg-white/5 h-1.5 rounded-full mt-3 overflow-hidden">
                          <div className="bg-primary h-full" style={{ width: progressWidth(p.status) }} />
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-xs font-black text-white/80">{p.quantity ?? 1}</span>
                      </td>
                      <td className="px-6 py-5">
                        {p.batchId ? (
                          <Link href={`/batches/${p.batchId}`} className="text-xs font-black uppercase tracking-widest text-primary hover:underline">
                            {p.batch?.code || "—"}{p.batch?.name ? ` • ${p.batch.name}` : ""}
                          </Link>
                        ) : (
                          <span className="text-xs font-bold text-on-surface-variant">—</span>
                        )}
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-xs font-bold text-white/80">{p.location || "—"}</span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <span className="text-sm font-black text-primary">₵ {Number(p.price || 0).toLocaleString()}</span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => router.push(`/products/${p.id}`)}
                            className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                            type="button"
                            title="View"
                          >
                            <Eye className="h-5 w-5 text-white/80" />
                          </button>
                          <button
                            onClick={() => openEdit(p)}
                            className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                            type="button"
                            title="Edit"
                          >
                            <Pencil className="h-5 w-5 text-primary" />
                          </button>
                          <button
                            onClick={async () => {
                              setOpError(null);
                              setOpStatus(null);
                              const ok = window.confirm(`Delete "${p.name}"? This cannot be undone.`);
                              if (!ok) return;
                              try {
                                const res = await deleteProductAdmin(p.id);
                                if (!res.success) {
                                  setOpError(typeof res.error === "string" ? res.error : "Failed to delete");
                                  return;
                                }
                                setOpStatus("Product deleted");
                                await execute();
                              } catch (e) {
                                setOpError(e instanceof Error ? e.message : "Failed to delete");
                              }
                            }}
                            className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                            type="button"
                            title="Delete"
                          >
                            <Trash2 className="h-5 w-5 text-error" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {!isSearching && results.length === 0 && !error ? (
            <div className="mt-10 bg-white/5 border border-white/10 rounded-2xl p-6">
              <p className="text-sm font-bold text-on-surface-variant">No results. Try a different query.</p>
            </div>
          ) : null}
          {error && (
            <div className="mt-10 bg-error/10 border border-error/20 rounded-2xl p-6">
              <p className="text-sm font-bold text-error">{error}</p>
            </div>
          )}
        </div>
      </main>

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
              className="w-full max-w-2xl bg-surface-container rounded-xl p-6 md:p-8 border border-primary/30 relative shadow-2xl"
            >
              <div className="flex items-start justify-between gap-6 mb-8">
                <div>
                  <h2 className="text-2xl font-black text-white mb-2">Edit Product</h2>
                  <p className="text-on-surface-variant text-sm font-mono">{editing.id}</p>
                </div>
                <button onClick={() => setEditing(null)} className="p-2 text-on-surface-variant hover:text-white transition-colors" type="button">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name</label>
                    <input value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="text" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">IMEI / Identifier</label>
                    <input value={editIdentifier} onChange={(e) => setEditIdentifier(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="text" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Status</label>
                    <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as InventoryStatus)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                      {isManager ? <option value={InventoryStatus.CHINA_WAREHOUSE}>CHINA_WAREHOUSE</option> : null}
                      <option value={InventoryStatus.IN_TRANSIT}>IN_TRANSIT</option>
                      <option value={InventoryStatus.GHANA_HUB}>GHANA_HUB</option>
                      <option value={InventoryStatus.RMA}>RMA</option>
                      <option value={InventoryStatus.SOLD}>SOLD</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Qty</label>
                    <input value={editQty} onChange={(e) => setEditQty(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="number" min={0} step="1" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Price (GHS)</label>
                    <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" type="number" min={0} step="1" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Warehouse / Location</label>
                  <select
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">—</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name}
                      </option>
                    ))}
                    {warehouses.length === 0 && editLocation ? <option value={editLocation}>{editLocation}</option> : null}
                  </select>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setEditing(null)} className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all" type="button" disabled={isSaving}>
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      if (!editing) return;
                      setIsSaving(true);
                      setOpError(null);
                      setOpStatus(null);
                      const qty = Number(editQty);
                      const price = Number(editPrice);
                      const res = await updateProductAdmin({
                        id: editing.id,
                        name: editName.trim(),
                        identifier: editIdentifier.trim(),
                        status: editStatus,
                        quantity: Number.isFinite(qty) ? qty : undefined,
                        price: Number.isFinite(price) ? price : undefined,
                        location: editLocation.trim(),
                      });
                      if (!res.success) {
                        setOpError(typeof res.error === "string" ? res.error : "Failed to update");
                        setIsSaving(false);
                        return;
                      }
                      setEditing(null);
                      setOpStatus("Product updated");
                      await execute();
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

      {/* Bottom Nav (Mobile) */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center px-6 pb-8 pt-4 bg-zinc-950/90 backdrop-blur-3xl z-50 rounded-t-[40px] shadow-[0_-20px_50px_rgba(0,240,255,0.1)] border-t border-white/5">
        {[
          { label: "Home", icon: Globe },
          { label: "Search", icon: Search, active: true },
          { label: "RMA", icon: RefreshCcw },
          { label: "Config", icon: Settings }
        ].map((item) => (
          <button key={item.label} className={`flex flex-col items-center gap-1.5 transition-all ${item.active ? "text-primary scale-110" : "text-zinc-500 hover:text-white"}`}>
            <item.icon className="h-6 w-6" />
            <span className="text-[10px] font-black uppercase tracking-widest">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function Settings({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
