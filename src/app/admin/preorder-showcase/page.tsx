"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowRight, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { CONDITION_GRADES } from "@/lib/grades";
import { deletePreorderShowcaseItem, listPreorderShowcaseAdmin, movePreorderShowcaseToBatch, upsertPreorderShowcaseItem } from "@/app/actions/preorderShowcase";
import { listInflowBatches } from "@/app/actions/batch";

type ShowcaseRow = any;

const STORAGE_OPTIONS = ["32GB", "64GB", "128GB", "256GB", "512GB", "1TB"] as const;
const RAM_OPTIONS = ["2GB RAM", "3GB RAM", "4GB RAM", "6GB RAM", "8GB RAM", "12GB RAM", "16GB RAM"] as const;

function stripTags(v: any) {
  return String(v || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseVariants(v: string) {
  const s = stripTags(v);
  return s
    .split(/[,/|•]+/g)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function extractStorageAndRam(variant: string) {
  const v = stripTags(variant);
  const ramMatch = v.match(/(\d+(?:\.\d+)?)\s*(GB|TB)\s*RAM/i);
  const storageMatch = v.match(/(\d+(?:\.\d+)?)\s*(GB|TB)(?!\s*RAM)/i);
  const storage = storageMatch ? `${storageMatch[1]}${storageMatch[2].toUpperCase()}` : "";
  const ram = ramMatch ? `${ramMatch[1]}${ramMatch[2].toUpperCase()} RAM` : "";
  return { storage, ram };
}

function extractSpecsFromMobileSpecs(data: any) {
  let brand = stripTags(data?.brand);
  let model = stripTags(data?.model);
  if (!brand && model.includes(" ")) {
    const first = model.split(" ")[0];
    if (first.length >= 3) {
      brand = first;
      model = model.slice(first.length).trim();
    }
  }
  const os = stripTags(data?.os);
  const chipset = stripTags(data?.specifications?.Platform?.Chipset);
  const display = stripTags(data?.specifications?.Display?.Size);
  const storageRaw = stripTags(data?.storage) || stripTags(data?.specifications?.Memory?.Internal);
  const variants = parseVariants(storageRaw);

  const baseParts = [os, chipset || display].filter(Boolean);
  const baseSpecs = Array.from(new Set(baseParts)).slice(0, 3).join(" • ");

  const detectedStorages: string[] = [];
  const detectedRams: string[] = [];
  for (const v of variants) {
    const { storage, ram } = extractStorageAndRam(v);
    if (storage) detectedStorages.push(storage);
    if (ram) detectedRams.push(ram);
  }
  const detectedStorage = Array.from(new Set(detectedStorages))[0] || "";
  const detectedRam = Array.from(new Set(detectedRams))[0] || "";
  return { brand, model, baseSpecs, detectedStorage, detectedRam, imageUrl: stripTags(data?.imageUrl) };
}

export default function AdminPreorderShowcasePage() {
  const { isSidebarMinimized } = useConfig();
  const [rows, setRows] = useState<ShowcaseRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [q, setQ] = useState("");
  const [conditionGrades, setConditionGrades] = useState<string[]>(() => [...(CONDITION_GRADES as readonly string[])]);

  const [editing, setEditing] = useState<ShowcaseRow | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [specs, setSpecs] = useState("");
  const [storage, setStorage] = useState("");
  const [ram, setRam] = useState("");
  const [price, setPrice] = useState("");
  const [grade, setGrade] = useState<string>(String(CONDITION_GRADES[0] || "BRAND NEW WITH BOX"));
  const [description, setDescription] = useState("");
  const [imageList, setImageList] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const catalogAbortRef = useRef<AbortController | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<any[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isCatalogSearching, setIsCatalogSearching] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isLoadingInfo, setIsLoadingInfo] = useState(false);

  const [moving, setMoving] = useState<any | null>(null);
  const [isMoveOpen, setIsMoveOpen] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [batchOptions, setBatchOptions] = useState<any[]>([]);
  const [isBatchesLoading, setIsBatchesLoading] = useState(false);
  const [batchId, setBatchId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");
  const [moveQty, setMoveQty] = useState("1");
  const [moveUnitPrice, setMoveUnitPrice] = useState("");

  const refresh = async () => {
    setIsLoading(true);
    setErrorText(null);
    setStatusText(null);
    const r = await listPreorderShowcaseAdmin({ take: 200, includeInactive });
    if (!r.success) {
      setRows([]);
      setErrorText(typeof r.error === "string" ? r.error : "Failed to load");
      setIsLoading(false);
      return;
    }
    setRows((r.data as any) || []);
    setIsLoading(false);
  };

  useEffect(() => {
    refresh();
  }, [includeInactive]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const cfg = await fetch("/api/public-config", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      if (!mounted) return;
      const gradesIn = cfg?.data?.storefront?.conditionGrades;
      if (Array.isArray(gradesIn) && gradesIn.length) {
        const list = (gradesIn as any[])
          .map((x) => String(x || "").trim())
          .filter(Boolean)
          .slice(0, 50);
        if (list.length) setConditionGrades(list);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r: any) => {
      const hay = `${r?.name || ""} ${r?.brand || ""} ${r?.category || ""} ${r?.specs || ""} ${r?.grade || ""}`.toLowerCase();
      return hay.includes(s);
    });
  }, [rows, q]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setBrand("");
    setCategory("");
    setSpecs("");
    setStorage("");
    setRam("");
    setPrice("");
    setGrade(String(conditionGrades[0] || CONDITION_GRADES[0] || "BRAND NEW WITH BOX"));
    setDescription("");
    setImageList([]);
    setIsActive(true);
    setCatalogQuery("");
    setCatalogResults([]);
    setCatalogError(null);
    setIsCatalogSearching(false);
    setIsCatalogOpen(false);
    setIsLoadingInfo(false);
    setIsModalOpen(true);
  };

  const openEdit = (r: any) => {
    setEditing(r);
    setName(String(r?.name || ""));
    setBrand(String(r?.brand || ""));
    setCategory(String(r?.category || ""));
    setSpecs(String(r?.specs || ""));
    setStorage(String(r?.storage || ""));
    setRam(String(r?.ram || ""));
    setPrice(r?.price != null ? String(r.price) : "");
    setGrade(String(r?.grade || String(conditionGrades[0] || CONDITION_GRADES[0] || "BRAND NEW WITH BOX")));
    setDescription(String(r?.description || ""));
    const imgs = [
      String(r?.image || "").trim(),
      ...(Array.isArray(r?.images) ? (r.images as any[]).map((x) => String(x || "").trim()) : []),
    ].filter(Boolean);
    setImageList(Array.from(new Set(imgs)).slice(0, 10));
    setIsActive(Boolean(r?.isActive ?? true));
    setCatalogQuery("");
    setCatalogResults([]);
    setCatalogError(null);
    setIsCatalogSearching(false);
    setIsCatalogOpen(false);
    setIsLoadingInfo(false);
    setIsModalOpen(true);
  };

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
    if (!isModalOpen) return;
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
  }, [catalogQuery, isModalOpen]);

  const storageSelectOptions = useMemo(() => {
    const base = [...STORAGE_OPTIONS];
    if (storage.trim() && !base.includes(storage.trim() as any)) return [storage.trim(), ...base];
    return base;
  }, [storage]);

  const ramSelectOptions = useMemo(() => {
    const base = [...RAM_OPTIONS];
    if (ram.trim() && !base.includes(ram.trim() as any)) return [ram.trim(), ...base];
    return base;
  }, [ram]);

  const pickCatalogPhone = async (slug: string) => {
    setIsLoadingInfo(true);
    setCatalogError(null);
    try {
      const res = await fetch(`/api/mobile-specs/phone/${encodeURIComponent(slug)}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setCatalogError(json?.error || "Failed to fetch device details");
        setIsLoadingInfo(false);
        return;
      }
      const payload = json?.data ?? json;
      let { brand, model, baseSpecs, detectedStorage, detectedRam } = extractSpecsFromMobileSpecs(payload);
      if (!brand) {
        const raw = String(slug || "").split("_")[0] || "";
        const clean = raw.replace(/[^a-z0-9]+/gi, "").trim();
        if (clean) brand = clean.charAt(0).toUpperCase() + clean.slice(1);
      }
      const finalName = [brand, model].filter(Boolean).join(" ").trim();
      const finalSpecs = [detectedRam, baseSpecs].filter(Boolean).join(" • ").trim();
      if (brand) setBrand(brand);
      if (finalName) setName(finalName);
      if (!category.trim()) setCategory("Phone");
      if (finalSpecs) setSpecs(finalSpecs);
      if (detectedRam) setRam(detectedRam);
      setCatalogQuery("");
      setCatalogResults([]);
      setCatalogError(null);
      setIsCatalogOpen(false);
      setIsLoadingInfo(false);
    } catch (e: any) {
      setCatalogError(e?.message || "Failed to fetch device details");
      setIsLoadingInfo(false);
    }
  };

  const save = async () => {
    setIsSaving(true);
    setErrorText(null);
    setStatusText(null);
    const imgs = Array.from(new Set(imageList.map((x) => String(x || "").trim()).filter(Boolean))).slice(0, 10);

    if (!storage.trim() || !ram.trim()) {
      setErrorText("Storage and RAM are required.");
      setIsSaving(false);
      return;
    }

    const parsedPrice = price.trim() ? Number(price) : undefined;
    const res = await upsertPreorderShowcaseItem({
      id: editing?.id || undefined,
      name: name.trim(),
      brand: brand.trim(),
      category: category.trim(),
      specs: specs.trim(),
      storage: storage.trim(),
      ram: ram.trim(),
      price: parsedPrice != null && Number.isFinite(parsedPrice) ? parsedPrice : undefined,
      grade: grade.trim(),
      description: description.trim() || undefined,
      image: imgs[0] || undefined,
      images: imgs.length ? imgs : undefined,
      isActive,
    } as any);

    setIsSaving(false);
    if (!res.success) {
      setErrorText(typeof res.error === "string" ? res.error : "Failed to save");
      return;
    }
    setIsModalOpen(false);
    setStatusText(editing ? "Updated" : "Created");
    await refresh();
  };

  const remove = async (id: string) => {
    const ok = window.confirm("Delete this preorder showcase device? This cannot be undone.");
    if (!ok) return;
    setErrorText(null);
    setStatusText(null);
    const r = await deletePreorderShowcaseItem({ id });
    if (!r.success) {
      setErrorText(typeof r.error === "string" ? r.error : "Failed to delete");
      return;
    }
    setStatusText("Deleted");
    await refresh();
  };

  const openMove = async (r: any) => {
    setMoving(r);
    setBatchId("");
    setCustomerName("");
    setCustomerPhone("");
    setNote("");
    setMoveQty("1");
    setMoveUnitPrice(r?.price != null ? String(r.price) : "");
    setIsMoveOpen(true);
    setIsBatchesLoading(true);
    const b = await listInflowBatches();
    if (b.success) setBatchOptions((b.data as any[]) || []);
    else setBatchOptions([]);
    setIsBatchesLoading(false);
  };

  const moveToBatch = async () => {
    if (!moving?.id) return;
    setIsMoving(true);
    setErrorText(null);
    setStatusText(null);
    const qty = Math.max(1, Math.floor(Number(moveQty || 1)));
    const unitPrice = Number(moveUnitPrice);
    const res = await movePreorderShowcaseToBatch({
      showcaseId: String(moving.id),
      batchId: String(batchId),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      note: note.trim() || undefined,
      quantity: qty,
      unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
    } as any);
    setIsMoving(false);
    if (!res.success) {
      setErrorText(typeof res.error === "string" ? res.error : "Failed to move");
      return;
    }
    setIsMoveOpen(false);
    setMoving(null);
    setStatusText("Moved to batch preorders");
    await refresh();
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">Preorder Showcase</h1>
              <p className="text-on-surface-variant text-lg font-light">
                Devices listed for customers to view and contact the shop (not added to warehouse stock).
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 w-full md:w-[420px]">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="bg-transparent outline-none text-sm font-semibold w-full text-on-surface placeholder:text-on-surface-variant"
                  placeholder="Search name, brand, category, specs, condition…"
                  type="text"
                />
              </div>
              <label className="flex items-center gap-2 bg-surface-container-highest/40 border border-white/10 rounded-xl px-4 py-3 text-sm font-semibold text-on-surface">
                <input
                  checked={includeInactive}
                  onChange={(e) => setIncludeInactive(e.target.checked)}
                  type="checkbox"
                />
                Include inactive
              </label>
              <button
                onClick={openCreate}
                className="px-6 py-3 bg-primary text-on-primary rounded-xl font-black uppercase tracking-widest text-xs hover:brightness-110 active:scale-95 transition-all inline-flex items-center gap-2"
                type="button"
              >
                <Plus className="h-4 w-4" />
                Add Device
              </button>
            </div>
          </header>

          {errorText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
              <AlertCircle className="h-5 w-5 text-error mt-0.5" />
              <p className="text-sm text-error font-semibold">{errorText}</p>
            </div>
          ) : null}
          {statusText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
              <p className="text-sm text-primary font-semibold">{statusText}</p>
            </div>
          ) : null}

          <section className="glass-card rounded-xl p-8 border border-white/5 inner-glow shadow-premium space-y-4">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-bold text-on-surface-variant">
                {filtered.length} items
              </p>
              <button
                onClick={refresh}
                className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all"
                type="button"
              >
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[1100px] w-full border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Name</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Brand</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Category</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Condition</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Price</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-left">Active</th>
                    <th className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant/70 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {!isLoading ? (
                    filtered.map((r: any) => (
                      <tr key={r.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-4 py-4">
                          <div className="font-black text-white">{r.name}</div>
                          <div className="text-[11px] text-on-surface-variant font-bold truncate max-w-[520px]">{r.specs}</div>
                        </td>
                        <td className="px-4 py-4 text-sm font-bold text-white/90">{r.brand}</td>
                        <td className="px-4 py-4 text-sm font-bold text-white/90">{r.category}</td>
                        <td className="px-4 py-4 text-sm font-bold text-white/90">{r.grade}</td>
                        <td className="px-4 py-4 text-right text-sm font-black text-primary">
                          {r.price != null ? `₵ ${Number(r.price).toLocaleString()}` : "—"}
                        </td>
                        <td className="px-4 py-4 text-sm font-black text-white/80">{r.isActive ? "YES" : "NO"}</td>
                        <td className="px-4 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              onClick={() => openEdit(r)}
                              className="px-4 py-2 rounded-full bg-surface-container-highest border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all inline-flex items-center gap-2"
                              type="button"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              onClick={() => openMove(r)}
                              className="px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/15 transition-all inline-flex items-center gap-2"
                              type="button"
                            >
                              <ArrowRight className="h-3 w-3" />
                              Move
                            </button>
                            <button
                              onClick={() => remove(String(r.id))}
                              className="px-4 py-2 rounded-full bg-error/10 border border-error/20 text-[10px] font-black uppercase tracking-widest text-error hover:bg-error/15 transition-all inline-flex items-center gap-2"
                              type="button"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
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
                  {!isLoading && filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-on-surface-variant font-bold">
                        No devices yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      {isModalOpen ? (
        <div className="fixed inset-0 z-[100]">
          <button onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-lg" type="button" />
          <div className="relative mx-auto mt-10 mb-10 w-full max-w-2xl bg-surface-container rounded-2xl p-6 border border-white/10 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-black text-white">{editing ? "Edit Device" : "Add Device"}</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all" type="button">
                <X className="h-5 w-5 text-white" />
              </button>
            </div>

            <div className="relative">
              <div className="flex items-center gap-2 bg-surface-container-high border border-white/10 rounded-xl px-4 py-3">
                <Search className="h-4 w-4 text-on-surface-variant" />
                <input
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  className="bg-transparent outline-none text-sm font-semibold w-full text-on-surface placeholder:text-on-surface-variant"
                  placeholder="Search phone to autofill…"
                  type="text"
                />
                {isCatalogSearching || isLoadingInfo ? (
                  <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                ) : null}
              </div>
              {isCatalogOpen ? (
                <div className="absolute z-[200] left-0 right-0 mt-2 bg-surface-container-high border border-white/10 rounded-xl overflow-hidden shadow-premium">
                  {catalogError ? (
                    <div className="px-4 py-3 text-sm font-semibold text-error">{catalogError}</div>
                  ) : null}
                  {!catalogError && catalogResults.length === 0 ? (
                    <div className="px-4 py-3 text-sm font-semibold text-on-surface-variant">No matches</div>
                  ) : null}
                  <div className="max-h-[280px] overflow-y-auto">
                    {catalogResults.map((r: any) => (
                      <button
                        key={String(r?.slug || r?.id || r?.phone_name || Math.random())}
                        onClick={() => pickCatalogPhone(String(r?.slug || r?.id || ""))}
                        className="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/5 last:border-b-0"
                        type="button"
                      >
                        <div className="text-sm font-black text-white">{stripTags(r?.name || r?.phone_name || r?.title || "Device")}</div>
                        <div className="text-[11px] font-bold text-on-surface-variant truncate">{stripTags(r?.description || r?.detail || r?.brand || "")}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Name" type="text" />
              <input value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Brand" type="text" />
              <input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Category" type="text" />
              <select value={grade} onChange={(e) => setGrade(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {(grade && !conditionGrades.includes(grade) ? [grade, ...conditionGrades] : conditionGrades).map((g) => (
                  <option key={g} value={g} className="bg-surface">
                    {g}
                  </option>
                ))}
              </select>
              <select value={storage} onChange={(e) => setStorage(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                <option value="" className="bg-surface">
                  Storage (required)
                </option>
                {storageSelectOptions.map((o) => (
                  <option key={o} value={o} className="bg-surface">
                    {o}
                  </option>
                ))}
              </select>
              <select value={ram} onChange={(e) => setRam(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                <option value="" className="bg-surface">
                  RAM (required)
                </option>
                {ramSelectOptions.map((o) => (
                  <option key={o} value={o} className="bg-surface">
                    {o}
                  </option>
                ))}
              </select>
              <input value={price} onChange={(e) => setPrice(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Price (optional, number)" type="number" />
              <label className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white flex items-center gap-3">
                <input checked={isActive} onChange={(e) => setIsActive(e.target.checked)} type="checkbox" />
                Active
              </label>
            </div>

            <textarea value={specs} onChange={(e) => setSpecs(e.target.value)} className="w-full mt-4 bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 min-h-[110px]" placeholder="Specs" />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full mt-4 bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 min-h-[110px]" placeholder="Description (optional)" />

            <div className="mt-4 bg-surface-container-high border border-white/10 rounded-xl px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Images (optional)</p>
                  <p className="text-xs text-white truncate">{imageList.length ? `${imageList.length} image(s)` : "—"}</p>
                </div>
                <label className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-all cursor-pointer flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
                  <Upload className="h-4 w-4 text-primary" />
                  {isUploading ? "Uploading…" : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = e.target.files ? Array.from(e.target.files) : [];
                      if (files.length === 0) return;
                      setIsUploading(true);
                      setErrorText(null);
                      try {
                        const form = new FormData();
                        files.forEach((f) => form.append("files", f));
                        const r = await fetch("/api/uploads?folder=preorder-showcase", { method: "POST", body: form }).then((r) => r.json());
                        const urls = Array.isArray(r?.urls) ? (r.urls as any[]).map((u) => String(u || "")).filter(Boolean) : [];
                        if (urls.length === 0) throw new Error("Upload failed");
                        setImageList((prev) => Array.from(new Set([...prev, ...urls])).slice(0, 10));
                      } catch (err: any) {
                        setErrorText(err?.message || "Upload failed");
                      }
                      setIsUploading(false);
                    }}
                  />
                </label>
              </div>
              {imageList.length ? (
                <div className="mt-4 flex flex-wrap gap-3">
                  {imageList.map((u) => (
                    <div key={u} className="relative w-16 h-16 rounded-xl overflow-hidden border border-white/10 bg-white/5">
                      <img src={u} alt="Upload" className="w-full h-full object-cover" />
                      <button
                        onClick={() => setImageList((prev) => prev.filter((x) => x !== u))}
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black/70 border border-white/10 flex items-center justify-center"
                        type="button"
                        title="Remove"
                      >
                        <X className="h-3 w-3 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={save}
                disabled={
                  isSaving ||
                  name.trim().length < 2 ||
                  brand.trim().length < 1 ||
                  category.trim().length < 1 ||
                  specs.trim().length < 2 ||
                  storage.trim().length < 1 ||
                  ram.trim().length < 1
                }
                className="flex-1 bg-primary text-on-primary py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                type="button"
              >
                {isSaving ? "Saving…" : "Save"}
              </button>
              <button
                onClick={() => setIsModalOpen(false)}
                className="flex-1 bg-white/5 text-zinc-200 py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] hover:bg-white/10 transition-all border border-white/10 active:scale-95"
                type="button"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isMoveOpen ? (
        <div className="fixed inset-0 z-[110]">
          <button onClick={() => setIsMoveOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-lg" type="button" />
          <div className="relative mx-auto mt-10 mb-10 w-full max-w-2xl bg-surface-container rounded-2xl p-6 border border-white/10 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-black text-white">Move to Batch Preorders</h3>
              <button onClick={() => setIsMoveOpen(false)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all" type="button">
                <X className="h-5 w-5 text-white" />
              </button>
            </div>

            <div className="glass-card inner-glow border border-white/5 rounded-2xl p-5">
              <p className="text-sm font-black text-white">{String(moving?.name || "")}</p>
              <p className="text-[11px] font-bold text-on-surface-variant mt-1">{String(moving?.specs || "")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              <select
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="" className="bg-surface">
                  {isBatchesLoading ? "Loading batches…" : "Select batch"}
                </option>
                {batchOptions.map((b: any) => (
                  <option key={String(b.id)} value={String(b.id)} className="bg-surface">
                    {String(b.code || "")} {b.name ? `• ${String(b.name)}` : ""}
                  </option>
                ))}
              </select>
              <input value={moveQty} onChange={(e) => setMoveQty(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Quantity" type="number" min={1} step={1} />
              <input value={moveUnitPrice} onChange={(e) => setMoveUnitPrice(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Unit price (GHS)" inputMode="decimal" />
              <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Customer phone" type="text" />
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="md:col-span-2 w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Customer name" type="text" />
            </div>

            <textarea value={note} onChange={(e) => setNote(e.target.value)} className="w-full mt-4 bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 min-h-[110px]" placeholder="Note (optional)" />

            <div className="flex gap-3 mt-6">
              <button
                onClick={moveToBatch}
                disabled={
                  isMoving ||
                  !moving?.id ||
                  !batchId.trim() ||
                  customerName.trim().length < 2 ||
                  customerPhone.trim().length < 6 ||
                  !Number.isFinite(Number(moveUnitPrice)) ||
                  Number(moveUnitPrice) < 0 ||
                  !Number.isFinite(Number(moveQty)) ||
                  Number(moveQty) < 1
                }
                className="flex-1 bg-primary text-on-primary py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                type="button"
              >
                {isMoving ? "Moving…" : "Move to Batch"}
              </button>
              <button
                onClick={() => setIsMoveOpen(false)}
                className="flex-1 bg-white/5 text-zinc-200 py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] hover:bg-white/10 transition-all border border-white/10 active:scale-95"
                type="button"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
