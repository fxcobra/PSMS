"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Plus, Save, AlertCircle, CheckCircle2, Search, Trash2, X } from "lucide-react";
import { createBatchPreorder, deleteBatchPreorder, listBatchPreorders } from "@/app/actions/batchPreorders";
import { getBatchDetails } from "@/app/actions/batch";

type ItemDraft = { name: string; quantity: string; unitPrice: string };

export default function BatchPreordersPage({ params }: { params: { id: string } }) {
  const { isSidebarMinimized } = useConfig();
  const batchId = params.id;
  const [batchCode, setBatchCode] = useState<string>("");
  const [batch, setBatch] = useState<any | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<ItemDraft[]>([{ name: "", quantity: "1", unitPrice: "" }]);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<any[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isCatalogSearching, setIsCatalogSearching] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const catalogAbortRef = useRef<AbortController | null>(null);

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    const [b, r] = await Promise.all([getBatchDetails(batchId), listBatchPreorders(batchId)]);
    if (b.success) {
      setBatchCode(String((b.data as any)?.code || ""));
      setBatch(b.data as any);
    } else {
      setBatchCode("");
      setBatch(null);
    }
    if (!r.success) {
      setOrders([]);
      setErrorText(typeof r.error === "string" ? r.error : "Failed to load preorders");
      setIsLoading(false);
      return;
    }
    setOrders((r.data as any) || []);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, [batchId]);

  const canCreatePreorder = useMemo(() => {
    const productsList = (batch as any)?.products as any[] | undefined;
    if (!productsList || productsList.length === 0) return true;
    const hasTransit = productsList.some((p) => p.status === "IN_TRANSIT");
    const hasHub = productsList.some((p) => p.status === "GHANA_HUB");
    return !(hasTransit || hasHub);
  }, [batch]);

  const runCatalogSearch = async (q: string) => {
    const query = q.trim();
    if (!query) return;
    catalogAbortRef.current?.abort();
    const ctrl = new AbortController();
    catalogAbortRef.current = ctrl;
    setIsCatalogSearching(true);
    setCatalogError(null);
    try {
      const res = await fetch(`/api/mobile-specs/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setCatalogResults([]);
        setCatalogError(json?.error || "Search failed");
        setIsCatalogSearching(false);
        setIsCatalogOpen(true);
        return;
      }
      const results = Array.isArray(json)
        ? json
        : Array.isArray(json?.data?.phones)
          ? json.data.phones
          : Array.isArray(json?.phones)
            ? json.phones
            : [];
      setCatalogResults(results.slice(0, 10));
      setIsCatalogSearching(false);
      setIsCatalogOpen(true);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        setIsCatalogSearching(false);
        return;
      }
      setCatalogResults([]);
      setCatalogError(e instanceof Error ? e.message : "Search failed");
      setIsCatalogSearching(false);
      setIsCatalogOpen(true);
    }
  };

  useEffect(() => {
    const q = catalogQuery.trim();
    if (q.length < 2) {
      setCatalogResults([]);
      setCatalogError(null);
      setIsCatalogSearching(false);
      setIsCatalogOpen(false);
      return;
    }
    const t = setTimeout(() => {
      runCatalogSearch(q);
    }, 350);
    return () => clearTimeout(t);
  }, [catalogQuery]);

  const pickCatalogResult = (r: any) => {
    const title = String(r?.title || r?.name || r?.phone_name || r?.model || "").trim();
    const brand = String(r?.brand || "").trim();
    const value = title ? title : brand ? brand : "Device";
    setItems((prev) => {
      const idx = prev.findIndex((x) => !x.name.trim());
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, name: value } : x));
      }
      return [...prev, { name: value, quantity: "1", unitPrice: "" }];
    });
    setCatalogQuery("");
    setCatalogResults([]);
    setCatalogError(null);
    setIsCatalogOpen(false);
  };

  const totalDraft = useMemo(() => {
    return items.reduce((sum, it) => sum + (Number(it.quantity || 0) * Number(it.unitPrice || 0)), 0);
  }, [items]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="space-y-3">
              <Link href={`/batches/${batchId}`} className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-on-surface-variant hover:text-white transition-colors">
                <ArrowLeft className="h-4 w-4" />
                Back to Batch
              </Link>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">Batch Preorders</h1>
              <p className="text-on-surface-variant text-lg font-light">{batchCode ? `Batch: ${batchCode}` : "—"}</p>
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section className="lg:col-span-5 glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">New Preorder</p>
                  <p className="text-xs text-on-surface-variant mt-1">Reserved items that won’t be added to system stock.</p>
                </div>
                <div className="text-xs font-black text-primary">₵ {Number(totalDraft || 0).toLocaleString()}</div>
              </div>
              {!canCreatePreorder ? (
                <div className="p-4 rounded-xl bg-error/10 border border-error/20">
                  <p className="text-sm text-error font-semibold">Preorders can only be added while the batch is still in China. This batch is already in transit/received.</p>
                </div>
              ) : null}

              <div className="space-y-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2 px-2">Customer Name</p>
                  <input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="text"
                    placeholder="Customer name"
                  />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2 px-2">Phone</p>
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    type="text"
                    placeholder="233XXXXXXXXX"
                  />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2 px-2">Note (optional)</p>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full min-h-[90px] bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="Any notes"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Items</p>
                  <button
                    onClick={() => setItems((prev) => [...prev, { name: "", quantity: "1", unitPrice: "" }])}
                    className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all inline-flex items-center gap-2"
                    type="button"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2 bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4">
                    <Search className="h-4 w-4 text-on-surface-variant" />
                    <input
                      value={catalogQuery}
                      onChange={(e) => setCatalogQuery(e.target.value)}
                      onFocus={() => {
                        if (catalogResults.length || catalogError) setIsCatalogOpen(true);
                      }}
                      className="bg-transparent outline-none text-sm font-bold text-white w-full placeholder:text-on-surface-variant"
                      placeholder="Search devices…"
                      type="text"
                    />
                    {catalogQuery.trim() ? (
                      <button
                        onClick={() => {
                          setCatalogQuery("");
                          setCatalogResults([]);
                          setCatalogError(null);
                          setIsCatalogOpen(false);
                        }}
                        className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                        type="button"
                      >
                        <X className="h-4 w-4 text-on-surface-variant" />
                      </button>
                    ) : null}
                  </div>
                  {isCatalogOpen ? (
                    <div className="absolute z-20 mt-2 w-full bg-surface-container border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
                      {isCatalogSearching ? (
                        <div className="px-5 py-4 text-sm text-on-surface-variant font-bold">Searching…</div>
                      ) : catalogError ? (
                        <div className="px-5 py-4 text-sm text-error font-bold">{catalogError}</div>
                      ) : catalogResults.length === 0 ? (
                        <div className="px-5 py-4 text-sm text-on-surface-variant font-bold">No results.</div>
                      ) : (
                        <div className="max-h-72 overflow-auto">
                          {catalogResults.map((r: any, idx: number) => (
                            <button
                              key={`${String(r?.slug || r?.id || r?.title || idx)}-${idx}`}
                              onClick={() => pickCatalogResult(r)}
                              className="w-full text-left px-5 py-4 hover:bg-white/5 transition-colors border-b border-white/5 last:border-b-0"
                              type="button"
                            >
                              <p className="text-sm font-black text-white">{String(r?.title || r?.name || r?.phone_name || "Device")}</p>
                              <p className="text-[11px] text-on-surface-variant font-bold">{String(r?.brand || r?.slug || "")}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {items.map((it, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                      <input
                        value={it.name}
                        onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                        className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                        type="text"
                        placeholder="Item name (e.g. iPhone 13 128GB)"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          value={it.quantity}
                          onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))}
                          className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                          type="number"
                          placeholder="Qty"
                        />
                        <input
                          value={it.unitPrice}
                          onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x)))}
                          className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                          type="number"
                          placeholder="Unit price (GHS)"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          disabled={items.length <= 1}
                          className="px-4 py-2 rounded-full bg-error/10 border border-error/20 text-error text-[10px] font-black uppercase tracking-widest hover:bg-error/20 transition-all disabled:opacity-60"
                          type="button"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={async () => {
                  if (!canCreatePreorder) {
                    setErrorText("Preorders can only be added while the batch is still in China.");
                    return;
                  }
                  setIsSaving(true);
                  setErrorText(null);
                  setStatusText(null);
                  const r = await createBatchPreorder({
                    batchId,
                    customerName: customerName.trim() || undefined,
                    customerPhone: customerPhone.trim() || undefined,
                    note: note.trim() || undefined,
                    items: items
                      .map((x) => ({ name: x.name.trim(), quantity: Number(x.quantity), unitPrice: Number(x.unitPrice) }))
                      .filter((x) => x.name && x.quantity > 0 && Number.isFinite(x.unitPrice)),
                  } as any);
                  if (!r.success) {
                    setErrorText(typeof r.error === "string" ? r.error : "Failed to create preorder");
                    setIsSaving(false);
                    return;
                  }
                  setCustomerName("");
                  setCustomerPhone("");
                  setNote("");
                  setItems([{ name: "", quantity: "1", unitPrice: "" }]);
                  setStatusText("Preorder created (SMS sent if enabled).");
                  await refresh();
                  setIsSaving(false);
                }}
                disabled={isSaving || !canCreatePreorder}
                className="w-full py-4 bg-primary text-on-primary rounded-full font-black flex items-center justify-center gap-2 shadow-lg hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                type="button"
              >
                <Save className="h-5 w-5" />
                {isSaving ? "Saving…" : "Create Preorder"}
              </button>
            </section>

            <section className="lg:col-span-7 glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Preorders</p>
                  <p className="text-xs text-on-surface-variant mt-1">Status auto-links to the batch. Final statuses are controlled by sales agents.</p>
                </div>
                <div className="text-xs font-black text-white/80">{orders.length} orders</div>
              </div>

              {isLoading ? (
                <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                  <p className="text-on-surface-variant font-bold">Loading…</p>
                </div>
              ) : orders.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                  <p className="text-on-surface-variant font-bold">No preorders yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((o) => (
                    <div key={o.id} className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                        <div>
                          <p className="text-white font-black">{o.code}</p>
                          <p className="text-xs text-on-surface-variant font-bold">{o.customerName} • {o.customerPhone}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="px-4 py-3 rounded-xl bg-surface-container-high border border-white/10 text-sm font-black text-white outline-none">
                            {o.status}
                          </div>
                          <button
                            onClick={async () => {
                              const ok = window.confirm("Remove this preorder from the batch? This cannot be undone.");
                              if (!ok) return;
                              setDeletingId(String(o.id));
                              setErrorText(null);
                              setStatusText(null);
                              const r = await deleteBatchPreorder({ orderId: String(o.id) } as any);
                              setDeletingId(null);
                              if (!r.success) {
                                setErrorText(typeof r.error === "string" ? r.error : "Failed to remove preorder");
                                return;
                              }
                              setStatusText("Preorder removed.");
                              await refresh();
                            }}
                            disabled={
                              deletingId === String(o.id) ||
                              !(String(o.status) === "CREATED" || String(o.status) === "CANCELLED")
                            }
                            className="px-4 py-3 rounded-xl bg-error/10 border border-error/20 text-error text-sm font-black hover:bg-error/15 transition-all disabled:opacity-60 inline-flex items-center gap-2"
                            type="button"
                            title="Remove"
                          >
                            <Trash2 className="h-4 w-4" />
                            {deletingId === String(o.id) ? "Removing…" : "Remove"}
                          </button>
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

                      {o.note ? (
                        <div className="text-xs text-on-surface-variant font-bold bg-surface-container/30 border border-white/10 rounded-2xl p-4">
                          {o.note}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
