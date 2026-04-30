"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ChevronRight, 
  Download, 
  Edit, 
  Search,
  Smartphone, 
  ShoppingCart, 
  Clock,
  CheckCircle2,
  Package,
  AlertCircle,
  RefreshCcw,
  Truck
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { bulkUpdateBatchStatus, getBatchDetails, updateBatch } from "@/app/actions/batch";
import { InventoryStatus } from "@prisma/client";
import { useConfig } from "@/context/ConfigContext";
import { useSession } from "next-auth/react";
import Link from "next/link";

export default function BatchDetails() {
  const { isSidebarMinimized } = useConfig();
  const { data: session } = useSession();
  const isManager = (session?.user as any)?.role === "MANAGER";
  const params = useParams();
  const batchId = String((params as any).id || "");
  const [batch, setBatch] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editName, setEditName] = useState("");
  const [editOrigin, setEditOrigin] = useState("");
  const [editEta, setEditEta] = useState("");
  const [editExpectedCount, setEditExpectedCount] = useState<string>("");
  const [editShippingCostGhs, setEditShippingCostGhs] = useState<string>("");
  const [bulkLocation, setBulkLocation] = useState("Kumasi Hub");
  const [invQuery, setInvQuery] = useState("");
  const [invStatus, setInvStatus] = useState<InventoryStatus | "ALL">("ALL");

  const refresh = async () => {
    const res = await getBatchDetails(batchId);
    if (!res.success) {
      setError(typeof res.error === "string" ? res.error : "Batch not found");
      setBatch(null);
      setIsLoading(false);
      return;
    }
    setBatch(res.data);
    setError(null);
    setIsLoading(false);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await getBatchDetails(batchId);
      if (!mounted) return;
      if (!res.success) {
        setError(typeof res.error === "string" ? res.error : "Batch not found");
        setBatch(null);
        setIsLoading(false);
        return;
      }
      setBatch(res.data);
      setError(null);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [batchId]);

  const stats = useMemo(() => {
    const products = batch?.products || [];
    const total = products.reduce((sum: number, p: any) => sum + (p.quantity || 1), 0);
    const inTransit = products.filter((p: any) => p.status === InventoryStatus.IN_TRANSIT).reduce((sum: number, p: any) => sum + (p.quantity || 1), 0);
    const inHub = products.filter((p: any) => p.status === InventoryStatus.GHANA_HUB).reduce((sum: number, p: any) => sum + (p.quantity || 1), 0);
    const inChina = products.filter((p: any) => p.status === InventoryStatus.CHINA_WAREHOUSE).reduce((sum: number, p: any) => sum + (p.quantity || 1), 0);
    const reservedQty = products.reduce((sum: number, p: any) => {
      const r = (p.reservations || []).reduce((s: number, rr: any) => s + (rr.quantity || 0), 0);
      return sum + r;
    }, 0);
    return { total, inTransit, inHub, inChina, reservedQty };
  }, [batch]);

  const filteredProducts = useMemo(() => {
    const products = ((batch?.products || []) as any[]).slice();
    const q = invQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (invStatus !== "ALL" && p.status !== invStatus) return false;
        if (!q) return true;
        const hay = [p.name, p.brand, p.category, p.specs, p.identifier, p.grade, p.location].filter(Boolean).join(" ").toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [batch, invQuery, invStatus]);

  const statusMeta = useMemo(() => {
    const products = batch?.products || [];
    const hasTransit = products.some((p: any) => p.status === InventoryStatus.IN_TRANSIT);
    const hasGhana = products.some((p: any) => p.status === InventoryStatus.GHANA_HUB);
    const hasChina = products.some((p: any) => p.status === InventoryStatus.CHINA_WAREHOUSE);
    const label = hasTransit ? "In Transit" : hasGhana ? "Received" : hasChina ? "China Warehouse" : "Batch";
    const className =
      label === "In Transit"
        ? "bg-secondary/10 text-secondary border-secondary/20"
        : label === "Received"
          ? "bg-primary/10 text-primary border-primary/20"
          : "bg-white/5 text-white border-white/10";
    return { label, className };
  }, [batch]);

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

  const nextBatchAction = useMemo(() => {
    const products = batch?.products || [];
    const hasChina = products.some((p: any) => p.status === InventoryStatus.CHINA_WAREHOUSE);
    const hasTransit = products.some((p: any) => p.status === InventoryStatus.IN_TRANSIT);
    if (hasChina) return { label: "Mark In Transit", from: InventoryStatus.CHINA_WAREHOUSE, to: InventoryStatus.IN_TRANSIT, style: "secondary" as const };
    if (hasTransit) return { label: "Mark Received", from: InventoryStatus.IN_TRANSIT, to: InventoryStatus.GHANA_HUB, style: "primary" as const };
    return null;
  }, [batch]);

  const currentLocation = useMemo(() => {
    const products = batch?.products || [];
    const counts = new Map<string, number>();
    for (const p of products) {
      const loc = String(p.location || "").trim();
      if (!loc) continue;
      counts.set(loc, (counts.get(loc) || 0) + (p.quantity || 1));
    }
    let bestKey = "";
    let bestVal = -1;
    counts.forEach((v, k) => {
      if (v > bestVal) {
        bestVal = v;
        bestKey = k;
      }
    });
    return bestKey || batch?.origin || "—";
  }, [batch]);

  const downloadManifest = () => {
    const products = batch?.products || [];
    const rows = products.map((p: any) => {
      const reserved = (p.reservations || []).reduce((s: number, rr: any) => s + (rr.quantity || 0), 0);
      return {
        batchCode: batch?.code || batchId,
        productId: p.id,
        brand: p.brand,
        model: p.name,
        storage: p.storage || "",
        ram: p.ram || "",
        qty: p.quantity || 1,
        grade: p.grade,
        identifier: p.identifier || "",
        status: p.status,
        location: p.location || "",
        reservedQty: reserved,
        priceGhs: p.price,
      };
    });

    const headers = Object.keys(rows[0] || { batchCode: "" });
    const esc = (v: any) => {
      const s = String(v ?? "");
      if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
      return s;
    };
    const csv = [headers.join(","), ...rows.map((r: any) => headers.map((h) => esc(r[h])).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `batch-manifest-${batch?.code || batchId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-surface pb-32 lg:pb-0">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 px-6 md:px-10 max-w-[1800px] mx-auto space-y-8 transition-all duration-500`}>
        {/* Header & Top Actions */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <nav className="flex items-center gap-2 text-on-surface-variant text-xs mb-2">
              <span className="hover:text-primary cursor-pointer transition-colors">Batches</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-primary font-bold">#{batch?.code || batchId}</span>
            </nav>
            <motion.h1 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-5xl font-black tracking-tight flex flex-wrap items-center gap-4"
            >
              {batch?.name ? batch.name : `Batch #${batch?.code || batchId}`}
              <span className={`text-sm font-bold px-3 py-1 rounded-full border shadow-[0_0_15px_rgba(214,116,255,0.15)] ${statusMeta.className}`}>
                {statusMeta.label}
              </span>
            </motion.h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={downloadManifest}
              className="flex items-center gap-2 px-6 py-3 bg-surface-container-highest hover:bg-surface-bright transition-colors rounded-xl border border-white/5 group"
              type="button"
            >
              <Download className="h-4 w-4 text-primary group-hover:rotate-12 transition-transform" />
              <span className="text-sm font-bold uppercase tracking-widest">Manifest</span>
            </button>
            {isManager ? (
              <Link
                href={`/batches/${batchId}/preorders`}
                className="flex items-center gap-2 px-6 py-3 bg-surface-container-highest hover:bg-surface-bright transition-colors rounded-xl border border-white/5"
              >
                <ShoppingCart className="h-4 w-4 text-primary" />
                <span className="text-sm font-bold uppercase tracking-widest">Preorders</span>
              </Link>
            ) : null}
            <button
              onClick={() => {
                setStatusText(null);
                setEditName(String(batch?.name || ""));
                setEditOrigin(String(batch?.origin || ""));
                setEditEta(batch?.eta ? new Date(batch.eta).toISOString().slice(0, 10) : "");
                setEditExpectedCount(batch?.expectedCount != null ? String(batch.expectedCount) : "");
                setEditShippingCostGhs(batch?.shippingCostGhs != null ? String(batch.shippingCostGhs) : "");
                setBulkLocation(currentLocation === "—" ? "Kumasi Hub" : currentLocation);
                setIsUpdateOpen(true);
              }}
              className="flex items-center gap-2 px-6 py-3 bg-primary text-on-primary-fixed hover:shadow-[0_0_20px_rgba(143,245,255,0.4)] transition-all rounded-xl"
              type="button"
            >
              <Edit className="h-4 w-4" />
              <span className="text-sm font-bold uppercase tracking-widest">Update</span>
            </button>
            <button
              onClick={refresh}
              className="flex items-center gap-2 px-5 py-3 bg-surface-container-highest hover:bg-surface-bright transition-colors rounded-xl border border-white/5"
              type="button"
              title="Refresh"
            >
              <RefreshCcw className="h-4 w-4 text-on-surface-variant" />
            </button>
          </div>
        </div>

        {statusText ? (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
            <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
            <p className="text-sm text-primary font-semibold">{statusText}</p>
          </div>
        ) : null}

        {isLoading ? (
          <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow">
            <p className="text-on-surface-variant font-bold">Loading batch…</p>
          </div>
        ) : error ? (
          <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow">
            <p className="text-error font-bold">{error}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="lg:col-span-2 glass-card rounded-xl overflow-hidden relative min-h-[400px] inner-glow"
              >
                <div className="p-8 h-full flex flex-col justify-between bg-surface-container-low">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70">Batch</p>
                    <h2 className="text-3xl font-black tracking-tight mt-2">{batch?.code || batchId}</h2>
                    {batch?.name ? <p className="text-on-surface-variant font-semibold mt-1">{batch.name}</p> : null}
                    <div className="mt-5 flex flex-col gap-2 text-sm text-on-surface-variant">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-primary" />
                        <span>{batch?.eta ? `ETA: ${new Date(batch.eta).toLocaleDateString()}` : "ETA: —"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-secondary" />
                        <span>In transit: {transitDates.inTransitAt ? transitDates.inTransitAt.toLocaleDateString() : "—"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-primary" />
                        <span>Received: {transitDates.receivedAt ? transitDates.receivedAt.toLocaleDateString() : "—"}</span>
                      </div>
                      <div className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/70">
                        {currentLocation}
                      </div>
                      <div className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/70">
                        Shipping: ₵ {Number((batch as any)?.shippingCostGhs || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Total</p>
                      <p className="text-2xl font-black text-white mt-1">{stats.total}</p>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Transit</p>
                      <p className="text-2xl font-black text-secondary mt-1">{stats.inTransit}</p>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Hub</p>
                      <p className="text-2xl font-black text-primary mt-1">{stats.inHub}</p>
                    </div>
                  </div>
                </div>
              </motion.div>

          {/* Summary Stats */}
              <div className="space-y-6">
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-card rounded-xl p-6 flex flex-col justify-between h-[188px] inner-glow"
            >
              <div>
                <Smartphone className="text-primary mb-2 h-6 w-6" />
                <h3 className="text-on-surface-variant text-xs font-bold uppercase tracking-widest">Total Quantity</h3>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black italic">{stats.total}</span>
                <span className="text-sm text-on-surface-variant">Units</span>
              </div>
            </motion.div>
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="glass-card rounded-xl p-6 flex flex-col justify-between h-[188px] inner-glow"
            >
              <div>
                <ShoppingCart className="text-secondary mb-2 h-6 w-6" />
                <h3 className="text-on-surface-variant text-xs font-bold uppercase tracking-widest">In Transit</h3>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black italic text-secondary">{stats.inTransit}</span>
                <span className="text-sm text-on-surface-variant">Units</span>
              </div>
              <div className="w-full bg-white/5 h-1 rounded-full mt-2 overflow-hidden">
                <div className="bg-secondary h-full shadow-[0_0_10px_rgba(214,116,255,0.5)]" style={{ width: stats.total ? `${Math.min(100, Math.round((stats.inTransit / stats.total) * 100))}%` : "0%" }} />
              </div>
            </motion.div>
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="glass-card rounded-xl p-6 flex flex-col justify-between h-[188px] inner-glow"
            >
              <div>
                <Package className="text-primary mb-2 h-6 w-6" />
                <h3 className="text-on-surface-variant text-xs font-bold uppercase tracking-widest">At Ghana Hub</h3>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black italic text-primary">{stats.inHub}</span>
                <span className="text-sm text-on-surface-variant">Units</span>
              </div>
              <div className="w-full bg-white/5 h-1 rounded-full mt-2 overflow-hidden">
                <div className="bg-primary h-full shadow-[0_0_10px_rgba(143,245,255,0.4)]" style={{ width: stats.total ? `${Math.min(100, Math.round((stats.inHub / stats.total) * 100))}%` : "0%" }} />
              </div>
            </motion.div>
              </div>
            </div>

        {/* Inventory List Section */}
            <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 px-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Batch Inventory</h2>
              <p className="text-xs text-on-surface-variant mt-1">{filteredProducts.length} item(s)</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={invQuery}
                  onChange={(e) => setInvQuery(e.target.value)}
                  className="bg-transparent outline-none text-sm font-semibold w-64 text-on-surface placeholder:text-on-surface-variant"
                  placeholder="Search devices..."
                  type="text"
                />
              </div>
              <select
                value={invStatus}
                onChange={(e) => setInvStatus(e.target.value as any)}
                className="bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface outline-none"
              >
                <option value="ALL">All</option>
                {isManager ? <option value={InventoryStatus.CHINA_WAREHOUSE}>CHINA_WAREHOUSE</option> : null}
                <option value={InventoryStatus.IN_TRANSIT}>IN_TRANSIT</option>
                <option value={InventoryStatus.GHANA_HUB}>GHANA_HUB</option>
                <option value={InventoryStatus.SOLD}>SOLD</option>
                <option value={InventoryStatus.RMA}>RMA</option>
              </select>
            </div>
          </div>

          <div className="glass-card rounded-xl border border-white/5 inner-glow overflow-x-auto">
            <table className="min-w-[1100px] w-full border-collapse">
              <thead>
                <tr className="bg-white/5 border-b border-white/10">
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 w-14">#</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70">Device</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70">Storage</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70">RAM</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70">Condition</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70">Identifier</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Qty</th>
                  {isManager ? (
                    <>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Purchase (CNY)</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">FX</th>
                      <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Cost (GHS)</th>
                    </>
                  ) : null}
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Retail (GHS)</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Total Retail</th>
                  <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredProducts.map((item: any, i: number) => {
                  const qty = Number(item.quantity || 1);
                  const retail = Number(item.price || 0);
                  const totalRetail = retail * qty;
                  const reservedQty = (item.reservations || []).reduce((s: number, rr: any) => s + (rr.quantity || 0), 0);
                  const purchaseCny = Number(item.purchaseCny || 0);
                  const rate = Number(item.fxRateCnyToGhs || 0);
                  const totalCost = purchaseCny > 0 && rate > 0 ? purchaseCny * rate * qty : 0;
                  const statusClass =
                    item.status === InventoryStatus.IN_TRANSIT
                      ? "text-secondary bg-secondary/10 border-secondary/20"
                      : item.status === InventoryStatus.GHANA_HUB
                        ? "text-primary bg-primary/10 border-primary/20"
                        : item.status === InventoryStatus.SOLD
                          ? "text-error bg-error/10 border-error/20"
                          : "text-on-surface-variant bg-white/5 border-white/10";

                  return (
                    <tr key={item.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-4 font-mono text-sm text-on-surface-variant">{String(i + 1).padStart(2, "0")}</td>
                      <td className="px-4 py-4">
                        <p className="font-bold text-on-surface">{item.name}</p>
                        <p className="text-xs text-on-surface-variant">{item.specs}</p>
                      </td>
                      <td className="px-4 py-4 text-sm font-bold text-on-surface-variant">{item.storage || "—"}</td>
                      <td className="px-4 py-4 text-sm font-bold text-on-surface-variant">{item.ram || "—"}</td>
                      <td className="px-4 py-4">
                        <span className="text-[10px] font-bold px-3 py-1 bg-white/5 rounded-full border border-white/10 uppercase tracking-wider">
                          {item.grade || "—"}
                        </span>
                        {reservedQty > 0 ? (
                          <span className="ml-2 text-[10px] font-bold px-3 py-1 bg-primary/10 text-primary rounded-full border border-primary/20 uppercase tracking-wider">
                            Pre-ordered
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-4 font-mono text-sm text-on-surface-variant">{item.identifier || "—"}</td>
                      <td className="px-4 py-4 text-right text-sm font-black text-white">{qty}</td>
                      {isManager ? (
                        <>
                          <td className="px-4 py-4 text-right text-sm font-bold text-on-surface-variant">
                            {purchaseCny > 0 ? purchaseCny.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}
                          </td>
                          <td className="px-4 py-4 text-right text-sm font-bold text-on-surface-variant">
                            {rate > 0 ? rate.toLocaleString(undefined, { maximumFractionDigits: 4 }) : "—"}
                          </td>
                          <td className="px-4 py-4 text-right text-sm font-bold text-on-surface-variant">
                            {totalCost > 0 ? `₵ ${totalCost.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "—"}
                          </td>
                        </>
                      ) : null}
                      <td className="px-4 py-4 text-right text-sm font-bold text-on-surface-variant">
                        ₵ {retail.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-black text-white">
                        ₵ {totalRetail.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-lg border ${statusClass}`}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
            </div>
          </>
        )}
      </main>

      <AnimatePresence>
        {isUpdateOpen && (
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
                  <h2 className="text-2xl font-black text-white mb-2">Update Batch</h2>
                  <p className="text-on-surface-variant text-sm">{batch?.code || batchId}</p>
                </div>
                <button
                  onClick={() => setIsUpdateOpen(false)}
                  className="p-2 text-on-surface-variant hover:text-white transition-colors"
                  type="button"
                >
                  <ChevronRight className="h-6 w-6 rotate-180" />
                </button>
              </div>

              <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Name (optional)</label>
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                      type="text"
                    />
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
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Origin</label>
                    <input
                      value={editOrigin}
                      onChange={(e) => setEditOrigin(e.target.value)}
                      className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                      type="text"
                    />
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
                </div>

                <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-4">Status Actions</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Location (optional)</label>
                      <input
                        value={bulkLocation}
                        onChange={(e) => setBulkLocation(e.target.value)}
                        className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                        type="text"
                        placeholder="Kumasi Hub"
                      />
                    </div>
                    <div className="flex items-end">
                      {nextBatchAction ? (
                        <button
                          onClick={async () => {
                            setIsSaving(true);
                            setStatusText(null);
                            const res = await bulkUpdateBatchStatus({
                              batchId,
                              fromStatus: nextBatchAction.from,
                              toStatus: nextBatchAction.to,
                              location: bulkLocation.trim() || undefined,
                            });
                            if (!res.success) {
                              setStatusText(nextBatchAction.to === InventoryStatus.IN_TRANSIT ? "Failed to mark in transit" : "Failed to mark received");
                              setIsSaving(false);
                              return;
                            }
                            setStatusText(`Marked ${res.data.count} items as ${String(nextBatchAction.to)}`);
                            await refresh();
                            setIsSaving(false);
                          }}
                          disabled={isSaving}
                          className={
                            nextBatchAction.style === "secondary"
                              ? "w-full py-4 rounded-2xl bg-secondary/20 text-secondary font-black uppercase tracking-widest text-xs border border-secondary/20 hover:bg-secondary/30 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                              : "w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                          }
                          type="button"
                        >
                          {nextBatchAction.to === InventoryStatus.IN_TRANSIT ? <Truck className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                          {nextBatchAction.label}
                        </button>
                      ) : (
                        <div className="w-full py-4 rounded-2xl bg-white/5 text-on-surface-variant font-black uppercase tracking-widest text-xs border border-white/10 text-center">
                          No status action
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 flex items-start gap-3 text-on-surface-variant">
                    <AlertCircle className="h-4 w-4 mt-0.5" />
                    <p className="text-xs">
                      Status changes are sequential: CHINA_WAREHOUSE → IN_TRANSIT → GHANA_HUB.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setIsUpdateOpen(false)}
                    className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all"
                    type="button"
                    disabled={isSaving}
                  >
                    Close
                  </button>
                  <button
                    onClick={async () => {
                      setIsSaving(true);
                      const expectedCount = editExpectedCount.trim() ? Number(editExpectedCount) : undefined;
                      const eta = editEta ? new Date(editEta) : undefined;
                      const shippingCostGhs = editShippingCostGhs.trim() ? Number(editShippingCostGhs) : undefined;
                      const res = await updateBatch({
                        id: batchId,
                        name: editName.trim() || undefined,
                        origin: editOrigin.trim() || undefined,
                        eta,
                        expectedCount: Number.isFinite(expectedCount as any) ? (expectedCount as any) : undefined,
                        shippingCostGhs: Number.isFinite(shippingCostGhs as any) ? (shippingCostGhs as any) : undefined,
                      });
                      if (!res.success) {
                        setStatusText(typeof res.error === "string" ? res.error : "Failed to update batch");
                        setIsSaving(false);
                        return;
                      }
                      setStatusText("Batch updated");
                      await refresh();
                      setIsSaving(false);
                    }}
                    disabled={isSaving}
                    className="flex-1 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60"
                    type="button"
                  >
                    {isSaving ? "Saving…" : "Save Batch"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
