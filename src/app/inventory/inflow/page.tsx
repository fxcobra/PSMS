"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { motion, AnimatePresence } from "framer-motion";
import { 
  PlusSquare, 
  Smartphone, 
  CheckCircle2, 
  X,
  Camera, 
  Trash2, 
  Save,
  Info,
  Maximize2,
  History,
  Search
} from "lucide-react";

import { useConfig } from "@/context/ConfigContext";
import { addInventory } from "@/app/actions/inventory";
import { createBatch, deleteBatch, getBatchDetails, listInflowBatches, updateBatch } from "@/app/actions/batch";
import { listWarehouses } from "@/app/actions/warehouse";
import { CONDITION_GRADES } from "@/lib/grades";

export default function InventoryInflow() {
  const { isSidebarMinimized } = useConfig();
  const [identifierMode, setIdentifierMode] = useState<"NONE" | "IMEI" | "SERIAL">("NONE");
  const [identifier, setIdentifier] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [deviceInfo, setDeviceInfo] = useState<any>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(false);
  const [deviceInfoError, setDeviceInfoError] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<any[]>([]);
  const [isCatalogSearching, setIsCatalogSearching] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [category, setCategory] = useState("Smartphones");
  const [grade, setGrade] = useState("");
  const [conditionGrades, setConditionGrades] = useState<string[]>(() => [...(CONDITION_GRADES as readonly string[])]);
  const [priceGhs, setPriceGhs] = useState("");
  const [purchaseCny, setPurchaseCny] = useState("");
  const [cnyToGhsRate, setCnyToGhsRate] = useState("1");
  const [location, setLocation] = useState("China Warehouse");
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [submitState, setSubmitState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [currentBatch, setCurrentBatch] = useState<{ id: string; code: string; name?: string | null; origin?: string | null; expectedCount?: number | null; count?: number } | null>(null);
  const [batchSearch, setBatchSearch] = useState("");
  const [recentBatches, setRecentBatches] = useState<Array<{ id: string; code: string; name?: string | null; origin?: string | null; expectedCount?: number | null; count: number }>>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storageOptions, setStorageOptions] = useState<string[]>([]);
  const [ramOptions, setRamOptions] = useState<string[]>([]);
  const [selectedStorage, setSelectedStorage] = useState<string>("");
  const [selectedRam, setSelectedRam] = useState<string>("");
  const [deviceBaseSpecs, setDeviceBaseSpecs] = useState<string>("");
  const [deviceImageUrl, setDeviceImageUrl] = useState<string>("");
  const catalogAbortRef = useRef<AbortController | null>(null);
  const [isCreateBatchOpen, setIsCreateBatchOpen] = useState(false);
  const [isEditBatchOpen, setIsEditBatchOpen] = useState(false);
  const [editBatchName, setEditBatchName] = useState("");
  const [editBatchOrigin, setEditBatchOrigin] = useState("");
  const [editBatchExpectedCount, setEditBatchExpectedCount] = useState("");
  const [isDeletingBatch, setIsDeletingBatch] = useState(false);
  const [newBatchName, setNewBatchName] = useState("");
  const [newBatchOrigin, setNewBatchOrigin] = useState("Shenzhen, China");
  const [newBatchExpectedCount, setNewBatchExpectedCount] = useState("");
  const [fxDate, setFxDate] = useState<string | null>(null);
  const [fxError, setFxError] = useState<string | null>(null);
  const [isFxLoading, setIsFxLoading] = useState(false);
  const catalogInputRef = useRef<HTMLInputElement | null>(null);
  const STORAGE_PRESETS = ["32GB", "64GB", "128GB", "256GB", "512GB", "1TB", "2TB"];
  const RAM_PRESETS = ["2GB RAM", "3GB RAM", "4GB RAM", "6GB RAM", "8GB RAM", "12GB RAM", "16GB RAM", "24GB RAM"];

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [res, w, cfg] = await Promise.all([
        listInflowBatches(),
        listWarehouses(),
        fetch("/api/public-config", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      ]);
      if (!mounted) return;
      if (!res.success) return;
      setRecentBatches(
        res.data.map((b: any) => ({
          id: b.id,
          code: b.code,
          name: b.name ?? null,
          origin: b.origin ?? null,
          expectedCount: b.expectedCount ?? null,
          count: b._count?.products || 0,
        }))
      );
      if (w.success) {
        const list = (w.data as any) || [];
        setWarehouses(list);
        if (list.length > 0 && !location) setLocation(list[0].name);
      }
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

  const refreshFxRate = async () => {
    setIsFxLoading(true);
    setFxError(null);
    try {
      const res = await fetch("/api/fx/rate?base=cny&quote=ghs", { method: "GET" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setFxError(json?.error || "Failed to load rate");
        setIsFxLoading(false);
        return;
      }
      const rate = json?.rate;
      if (typeof rate === "number" && Number.isFinite(rate)) {
        setCnyToGhsRate(String(rate));
        setFxDate(typeof json?.date === "string" ? json.date : null);
      }
      setIsFxLoading(false);
    } catch (e) {
      setFxError(e instanceof Error ? e.message : "Failed to load rate");
      setIsFxLoading(false);
    }
  };

  useEffect(() => {
    refreshFxRate();
  }, []);

  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    if (!q) return recentBatches;
    return recentBatches.filter(
      (b) =>
        b.code.toLowerCase().includes(q) ||
        (b.name || "").toLowerCase().includes(q) ||
        (b.origin || "").toLowerCase().includes(q)
    );
  }, [batchSearch, recentBatches]);

  const onCreateBatch = async () => {
    const expectedCount = newBatchExpectedCount.trim() ? Number(newBatchExpectedCount.trim()) : undefined;
    const name = newBatchName.trim() || undefined;
    const res = await createBatch({ name, origin: newBatchOrigin.trim() || undefined, expectedCount });
    if (!res.success) {
      setSubmitState("error");
      setSubmitError("Failed to create batch");
      return;
    }
    const created = { id: res.data.id, code: res.data.code, name: res.data.name ?? null, origin: res.data.origin ?? null, expectedCount: res.data.expectedCount ?? null, count: 0 };
    setCurrentBatch(created);
    setRecentBatches((prev) => [created, ...prev].slice(0, 25));
    setIsCreateBatchOpen(false);
    setNewBatchName("");
    setNewBatchExpectedCount("");
  };

  const openEditBatch = () => {
    if (!currentBatch) return;
    setEditBatchName(currentBatch.name || "");
    setEditBatchOrigin(currentBatch.origin || "");
    setEditBatchExpectedCount(currentBatch.expectedCount ? String(currentBatch.expectedCount) : "");
    setIsEditBatchOpen(true);
  };

  const onSaveBatchEdits = async () => {
    if (!currentBatch) return;
    const expectedCount = editBatchExpectedCount.trim() ? Number(editBatchExpectedCount.trim()) : undefined;
    const res = await updateBatch({
      id: currentBatch.id,
      name: editBatchName.trim() || undefined,
      origin: editBatchOrigin.trim() || undefined,
      expectedCount,
    });
    if (!res.success) {
      setSubmitState("error");
      setSubmitError("Failed to update batch");
      return;
    }

    const updated = {
      ...currentBatch,
      name: res.data.name ?? null,
      origin: res.data.origin ?? null,
      expectedCount: res.data.expectedCount ?? null,
    };
    setCurrentBatch(updated);
    setRecentBatches((prev) =>
      prev.map((b) => (b.id === updated.id ? { ...b, name: updated.name, origin: updated.origin, expectedCount: updated.expectedCount } : b))
    );
    setIsEditBatchOpen(false);
  };

  const onDeleteCurrentBatch = async () => {
    if (!currentBatch) return;
    setIsDeletingBatch(true);
    const res = await deleteBatch(currentBatch.id);
    if (!res.success) {
      setSubmitState("error");
      setSubmitError("Failed to delete batch");
      setIsDeletingBatch(false);
      return;
    }
    setRecentBatches((prev) => prev.filter((b) => b.id !== currentBatch.id));
    setCurrentBatch(null);
    setIsDeletingBatch(false);
    setIsEditBatchOpen(false);
  };

  useEffect(() => {
    if (!deviceInfo) return;

    if (deviceInfo?.model) {
      if (deviceInfo.model.toLowerCase().includes("ipad")) setCategory("Tablets");
      if (deviceInfo.model.toLowerCase().includes("macbook")) setCategory("Laptops");
      if (deviceInfo.model.toLowerCase().includes("airpods")) setCategory("Audio");
    }
  }, [deviceInfo]);

  const stripTags = (v: unknown) => String(v || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

  const parseVariants = (raw: string) => {
    const clean = stripTags(raw);
    if (!clean) return [];
    const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
    const unique = Array.from(new Set(parts));
    return unique;
  };

  const extractStorageAndRam = (variant: string) => {
    const v = stripTags(variant);
    const ramMatch = v.match(/(\d+(?:\.\d+)?)\s*(GB|TB)\s*RAM/i);
    const storageMatch = v.match(/(\d+(?:\.\d+)?)\s*(GB|TB)(?!\s*RAM)/i);
    const storage = storageMatch ? `${storageMatch[1]}${storageMatch[2].toUpperCase()}` : "";
    const ram = ramMatch ? `${ramMatch[1]}${ramMatch[2].toUpperCase()} RAM` : "";
    return { storage, ram };
  };

  const extractSpecsFromMobileSpecs = (data: any) => {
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

    return { brand, model, baseSpecs, detectedStorage, detectedRam };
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

  const pickCatalogPhone = async (slug: string) => {
    setIsLoadingInfo(true);
    setDeviceInfoError(null);
    try {
      const res = await fetch(`/api/mobile-specs/phone/${encodeURIComponent(slug)}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setDeviceInfo(null);
        setDeviceInfoError(json?.error || "Failed to fetch device details");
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
      const chosenStorage = STORAGE_PRESETS.includes(detectedStorage) ? detectedStorage : STORAGE_PRESETS[2];
      const chosenRam = RAM_PRESETS.includes(detectedRam) ? detectedRam : RAM_PRESETS[4];
      setDeviceInfo({
        brand,
        model,
        specs: [chosenStorage, chosenRam, baseSpecs].filter(Boolean).join(" • "),
        grade: deviceInfo?.grade || "A",
      });
      setDeviceBaseSpecs(baseSpecs);
      setStorageOptions(STORAGE_PRESETS);
      setRamOptions(RAM_PRESETS);
      setSelectedStorage(chosenStorage);
      setSelectedRam(chosenRam);
      setDeviceImageUrl(stripTags(payload?.imageUrl));
      setCatalogQuery("");
      setCatalogResults([]);
      setCatalogError(null);
      setIsCatalogOpen(false);
      setIsLoadingInfo(false);
    } catch (e) {
      setDeviceInfo(null);
      setDeviceInfoError(e instanceof Error ? e.message : "Failed to fetch device details");
      setIsLoadingInfo(false);
    }
  };

  useEffect(() => {
    if (!deviceInfo) return;
    const specs = [selectedStorage, selectedRam, deviceBaseSpecs].filter(Boolean).join(" • ");
    setDeviceInfo((prev: any) => ({ ...prev, specs }));
  }, [selectedStorage, selectedRam, deviceBaseSpecs]);

  const clearSelectedDevice = () => {
    setDeviceInfo(null);
    setDeviceInfoError(null);
    setDeviceBaseSpecs("");
    setDeviceImageUrl("");
    setStorageOptions([]);
    setRamOptions([]);
    setSelectedStorage("");
    setSelectedRam("");
    setCatalogQuery("");
    setCatalogResults([]);
    setCatalogError(null);
    setIsCatalogOpen(false);
  };

  const estimatedGhs = useMemo(() => {
    const cny = Number(String(purchaseCny).replace(/,/g, ""));
    const rate = Number(String(cnyToGhsRate).replace(/,/g, ""));
    if (!Number.isFinite(cny) || !Number.isFinite(rate)) return null;
    if (cny <= 0 || rate <= 0) return null;
    return cny * rate;
  }, [purchaseCny, cnyToGhsRate]);

  const quantityNumber = useMemo(() => {
    const q = Number(String(quantity).replace(/,/g, ""));
    if (!Number.isFinite(q) || q <= 0) return 1;
    return Math.floor(q);
  }, [quantity]);

  const estimatedGhsTotal = useMemo(() => {
    if (!estimatedGhs) return null;
    return estimatedGhs * quantityNumber;
  }, [estimatedGhs, quantityNumber]);

  const retailTotal = useMemo(() => {
    const p = Number(String(priceGhs).replace(/,/g, ""));
    if (!Number.isFinite(p) || p <= 0) return null;
    return p * quantityNumber;
  }, [priceGhs, quantityNumber]);

  const onChoosePhotos = () => {
    fileInputRef.current?.click();
  };

  const onUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingPhotos(true);
    setSubmitError(null);
    try {
      const form = new FormData();
      Array.from(files).forEach((f) => form.append("files", f));
      const res = await fetch("/api/uploads?folder=inventory", { method: "POST", body: form });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(json?.error || "Upload failed");
        setIsUploadingPhotos(false);
        return;
      }
      const urls = Array.isArray(json?.urls) ? json.urls : [];
      setPhotoUrls((prev) => [...prev, ...urls].slice(0, 10));
      setIsUploadingPhotos(false);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Upload failed");
      setIsUploadingPhotos(false);
    }
  };

  const removePhoto = (url: string) => {
    setPhotoUrls((prev) => prev.filter((p) => p !== url));
  };

  const onAddToBatch = async () => {
    setSubmitState("saving");
    setSubmitError(null);

    const price = Number(String(priceGhs).replace(/,/g, ""));
    const qty = Number(String(quantity).replace(/,/g, ""));
    const purchase = Number(String(purchaseCny).replace(/,/g, ""));
    const rate = Number(String(cnyToGhsRate).replace(/,/g, ""));
    if (!deviceInfo?.model || !deviceInfo?.brand || !deviceInfo?.specs) {
      setSubmitState("error");
      setSubmitError("Device info not detected yet. Use Catalog Lookup to select the device model.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setSubmitState("error");
      setSubmitError("Enter a valid quantity.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setSubmitState("error");
      setSubmitError("Enter a valid retail price (GHS).");
      return;
    }
    if (!Number.isFinite(purchase) || purchase <= 0) {
      setSubmitState("error");
      setSubmitError("Enter a valid purchase price (CNY).");
      return;
    }
    if (!Number.isFinite(rate) || rate <= 0) {
      setSubmitState("error");
      setSubmitError("Enter a valid CNY → GHS rate.");
      return;
    }
    if (!grade) {
      setSubmitState("error");
      setSubmitError("Select a condition grade.");
      return;
    }

    const cleanIdentifier = identifierMode === "NONE" ? "" : identifier.trim();
    if (cleanIdentifier && cleanIdentifier.length < 6) {
      setSubmitState("error");
      setSubmitError("Identifier is too short.");
      return;
    }
    if (qty > 1 && cleanIdentifier) {
      setSubmitState("error");
      setSubmitError("Remove the identifier when adding quantity greater than 1.");
      return;
    }

    const batch = currentBatch;
    if (!batch) {
      setSubmitState("error");
      setSubmitError("Select a batch first.");
      return;
    }

    const result = await addInventory({
      name: deviceInfo.model,
      brand: deviceInfo.brand,
      category,
      specs: deviceInfo.specs,
      storage: selectedStorage || undefined,
      ram: selectedRam || undefined,
      price,
      purchaseCny: purchase,
      fxRateCnyToGhs: rate,
      grade,
      identifier: cleanIdentifier || undefined,
      quantity: qty,
      batchId: batch.id,
      location,
      image: photoUrls[0] || undefined,
      images: photoUrls.length ? photoUrls : undefined,
    });

    if (!result.success) {
      setSubmitState("error");
      setSubmitError(typeof result.error === "string" ? result.error : "Failed to add inventory");
      return;
    }

    setSubmitState("saved");
    setTimeout(() => setSubmitState("idle"), 2500);
    setIdentifierMode("NONE");
    setIdentifier("");
    setQuantity("1");
    setPurchaseCny("");
    setPriceGhs("");
    setGrade("");
    setPhotoUrls([]);
    clearSelectedDevice();
    setRecentBatches((prev) =>
      prev.map((b) => (b.id === batch!.id ? { ...b, count: b.count + qty } : b))
    );
    setCurrentBatch((prev) => (prev && prev.id === batch.id ? { ...prev, count: (prev.count || 0) + qty } : prev));
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`transition-all duration-500 ${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-28 px-8 pb-12`}>
        <div className="max-w-[1800px] mx-auto grid grid-cols-12 gap-8">
          {/* Header Section */}
          <div className="col-span-12 flex flex-col md:flex-row items-start md:items-end justify-between mb-4 gap-6">
            <div>
              <motion.h1 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-4xl font-bold tracking-tight mb-2"
              >
                Inventory Inflow
              </motion.h1>
              <p className="text-on-surface-variant">Manage incoming hardware from China suppliers and verify condition metrics.</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Current Batch</span>
                <span className="px-4 py-2 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-black uppercase tracking-widest">
                  {currentBatch ? currentBatch.code : "None"}
                </span>
                {currentBatch?.name ? (
                  <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">
                    {currentBatch.name}
                  </span>
                ) : null}
                <div className="flex items-center gap-2">
                  <input
                    value={batchSearch}
                    onChange={(e) => setBatchSearch(e.target.value)}
                    className="bg-surface-container-high border border-white/10 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest text-on-surface-variant outline-none focus:ring-2 focus:ring-primary/30 w-48"
                    placeholder="Search batch…"
                  />
                  {currentBatch && (
                    <>
                      <button
                        type="button"
                        onClick={openEditBatch}
                        className="px-3 py-2 rounded-full bg-surface-container-high border border-white/10 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:text-white hover:bg-white/5 transition-all"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentBatch(null)}
                        className="px-3 py-2 rounded-full bg-surface-container-high border border-white/10 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:text-white hover:bg-white/5 transition-all"
                      >
                        Clear
                      </button>
                    </>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {filteredBatches.slice(0, 4).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setCurrentBatch(b)}
                        className="px-3 py-2 rounded-full bg-surface-container-high border border-white/10 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:text-white hover:bg-white/5 transition-all"
                        title={`${b.name ? `${b.name} • ` : ""}${b.origin || "—"} • Items: ${b.count}${b.expectedCount ? ` • Expected: ${b.expectedCount}` : ""}`}
                      >
                        {b.code}{b.name ? ` • ${b.name}` : ""}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsCreateBatchOpen(true)}
              className="bg-surface-container-high hover:bg-surface-container-highest rounded-xl p-6 flex flex-col items-center justify-center gap-3 border border-primary/20 transition-all group premium-shadow w-48 h-48"
            >
              <PlusSquare className="h-10 w-10 text-primary group-hover:scale-110 transition-transform" />
              <span className="text-sm font-bold text-center">Create New<br/>Batch</span>
            </motion.button>
          </div>

          {/* Left Column: Add Phone Form */}
          <div className="col-span-12 lg:col-span-7 flex flex-col gap-8">
            <motion.section 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-surface-container-low rounded-xl p-8 border border-white/5 relative overflow-hidden inner-glow"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Smartphone className="text-primary h-6 w-6" />
                  Device Registration
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-6">
                {/* Identifier */}
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Serial / Identifier</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 px-4">
                    <select
                      value={identifierMode}
                      onChange={(e) => {
                        const v = e.target.value as any;
                        setIdentifierMode(v);
                        if (v === "NONE") setIdentifier("");
                      }}
                      className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                    >
                      <option value="NONE">No Identifier</option>
                      <option value="IMEI">IMEI</option>
                      <option value="SERIAL">Serial</option>
                    </select>

                    <div className="relative md:col-span-2">
                      <input
                        disabled={identifierMode === "NONE" || Number(String(quantity).replace(/,/g, "")) > 1}
                        className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-lg tracking-widest font-mono text-on-surface outline-none disabled:opacity-50"
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={identifierMode === "IMEI" ? "Enter IMEI" : identifierMode === "SERIAL" ? "Enter serial" : "Disabled"}
                      />
                      {isLoadingInfo ? (
                        <div className="absolute right-6 top-4 animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
                      ) : deviceInfo ? (
                        <CheckCircle2 className="absolute right-6 top-4 text-green-400 h-6 w-6" />
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Catalog Lookup (Mobile Specs)</label>
                  <div className="flex gap-3 px-4">
                    <div className="flex-1 relative">
                      <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                      <input
                        ref={catalogInputRef}
                        value={catalogQuery}
                        onChange={(e) => setCatalogQuery(e.target.value)}
                        onFocus={() => setIsCatalogOpen(true)}
                        className="w-full bg-surface-container rounded-full pl-12 pr-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                        placeholder="Search phone model (e.g. iPhone 15 Pro Max)"
                        type="text"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") runCatalogSearch(catalogQuery);
                        }}
                      />
                    </div>
                    <button
                      onClick={() => runCatalogSearch(catalogQuery)}
                      className="px-6 py-4 rounded-full bg-primary/10 border border-primary/20 text-primary font-black uppercase tracking-widest text-[10px] hover:bg-primary hover:text-on-primary transition-all disabled:opacity-60"
                      disabled={isCatalogSearching}
                    >
                      {isCatalogSearching ? "Searching..." : "Search"}
                    </button>
                    {deviceInfo && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCatalogOpen(true);
                            catalogInputRef.current?.focus();
                          }}
                          className="px-6 py-4 rounded-full bg-surface-container-high border border-white/10 text-on-surface-variant font-black uppercase tracking-widest text-[10px] hover:text-white hover:bg-white/5 transition-all"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={clearSelectedDevice}
                          className="px-6 py-4 rounded-full bg-surface-container-high border border-white/10 text-on-surface-variant font-black uppercase tracking-widest text-[10px] hover:text-white hover:bg-white/5 transition-all"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {catalogError && (
                    <div className="mt-3 px-4">
                      <div className="bg-error/10 border border-error/20 rounded-2xl p-4">
                        <p className="text-xs font-bold text-error">{catalogError}</p>
                      </div>
                    </div>
                  )}
                  <AnimatePresence>
                    {isCatalogOpen && (catalogResults.length > 0 || isCatalogSearching) && (
                      <>
                        <motion.button
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          onClick={() => setIsCatalogOpen(false)}
                          className="fixed inset-0 z-40"
                          type="button"
                        />
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          className="mt-3 px-4 relative z-50"
                        >
                          <div className="bg-surface-container-high border border-white/10 rounded-2xl overflow-hidden">
                            {catalogResults.map((r, idx) => {
                              const id = String(r?.slug || "");
                              const title = String(r?.name || r?.phone_name || "Device").trim();
                              const subtitle = String(r?.detail_url || "").trim();
                              return (
                                <button
                                  key={id || idx}
                                  onClick={() => id && pickCatalogPhone(id)}
                                  className="w-full text-left px-5 py-4 hover:bg-white/5 transition-all border-b border-white/5 last:border-b-0"
                                  disabled={!id}
                                  type="button"
                                >
                                  <div className="flex justify-between items-center">
                                    <div className="min-w-0">
                                      <p className="text-sm font-bold text-white truncate">{title}</p>
                                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mt-1 truncate">
                                        {subtitle || id || "—"}
                                      </p>
                                    </div>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-primary">Select</span>
                                  </div>
                                </button>
                              );
                            })}
                            {isCatalogSearching && (
                              <div className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">
                                Searching…
                              </div>
                            )}
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>

                {/* Device Details (Auto-filled) */}
                <AnimatePresence>
                  {deviceInfo && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="col-span-2 grid grid-cols-2 gap-6"
                    >
                      <div className="col-span-1">
                        <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Brand</label>
                        <input 
                          className="w-full bg-surface-container-highest/20 rounded-full px-6 py-4 border border-white/5 text-on-surface outline-none" 
                          readOnly 
                          value={deviceInfo.brand} 
                        />
                      </div>
                      <div className="col-span-1">
                        <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Model</label>
                        <input 
                          className="w-full bg-surface-container-highest/20 rounded-full px-6 py-4 border border-white/5 text-on-surface outline-none" 
                          readOnly 
                          value={deviceInfo.model} 
                        />
                      </div>
                      {storageOptions.length > 0 && (
                        <div className="col-span-1">
                          <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Storage</label>
                          <select
                            value={selectedStorage}
                            onChange={(e) => setSelectedStorage(e.target.value)}
                            className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                          >
                            {storageOptions.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {ramOptions.length > 0 && (
                        <div className="col-span-1">
                          <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">RAM</label>
                          <select
                            value={selectedRam}
                            onChange={(e) => setSelectedRam(e.target.value)}
                            className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                          >
                            {ramOptions.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Detected Specifications</label>
                        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex items-center gap-3">
                          <Info className="text-primary h-5 w-5 shrink-0" />
                          <p className="text-sm font-medium text-primary-container">{deviceInfo.specs || "—"} detected from device catalog.</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {deviceInfoError && (
                  <div className="col-span-2 px-4">
                    <div className="bg-error/10 border border-error/20 rounded-2xl p-4">
                      <p className="text-xs font-bold text-error">{deviceInfoError}</p>
                    </div>
                  </div>
                )}

                {/* Price Fields */}
                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Purchase Price (CNY)</label>
                  <div className="relative">
                    <input 
                      className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none" 
                      placeholder="¥ 0.00" 
                      type="number"
                      value={purchaseCny}
                      onChange={(e) => setPurchaseCny(e.target.value)}
                    />
                    <span className="absolute right-6 top-4 text-on-surface-variant">¥</span>
                  </div>
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">CNY → GHS Rate</label>
                  <div className="relative">
                    <input 
                      className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                      type="number"
                      value={cnyToGhsRate}
                      onChange={(e) => setCnyToGhsRate(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={refreshFxRate}
                      className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 rounded-full bg-surface-container-high border border-white/10 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:text-white hover:bg-white/5 transition-all disabled:opacity-60"
                      disabled={isFxLoading}
                      title={fxDate ? `Rate date: ${fxDate}` : "Refresh rate"}
                    >
                      {isFxLoading ? "..." : "Auto"}
                    </button>
                  </div>
                  {(fxError || fxDate) && (
                    <div className="mt-2 px-4">
                      {fxError ? (
                        <p className="text-[10px] font-black uppercase tracking-widest text-error">{fxError}</p>
                      ) : (
                        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Rate date: {fxDate}</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Estimated Cost (GHS)</label>
                  <div className="relative">
                    <input
                      className="w-full bg-surface-container-highest/30 text-on-surface-variant rounded-full px-6 py-4 border-none outline-none font-bold"
                      readOnly
                      type="text"
                      value={
                        estimatedGhsTotal
                          ? `₵ ${estimatedGhsTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                          : "₵ 0.00"
                      }
                    />
                    <span className="absolute right-6 top-4 text-on-surface-variant">₵</span>
                  </div>
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                  >
                    {["Smartphones", "Tablets", "Laptops", "Audio", "Accessories"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Condition Grade</label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                  >
                    <option value="">Select condition</option>
                    {(grade && !conditionGrades.includes(grade) ? [grade, ...conditionGrades] : conditionGrades).map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Quantity</label>
                  <div className="relative">
                    <input
                      className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                      placeholder="1"
                      type="number"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Retail Price (GHS)</label>
                  <div className="relative">
                    <input
                      className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                      placeholder="₵ 0.00"
                      type="number"
                      value={priceGhs}
                      onChange={(e) => setPriceGhs(e.target.value)}
                    />
                    <span className="absolute right-6 top-4 text-on-surface-variant">₵</span>
                  </div>
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-4">Warehouse</label>
                  <select
                    className="w-full bg-surface-container rounded-full px-6 py-4 border-none focus:ring-2 focus:ring-primary/40 text-on-surface outline-none"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name}
                      </option>
                    ))}
                    {warehouses.length === 0 ? <option value={location}>{location}</option> : null}
                  </select>
                </div>

                {/* Gallery Section */}
                <div className="col-span-2 mt-4">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-4 px-4">Device Photos</label>
                  <div className="flex gap-4 overflow-x-auto pb-2">
                    {photoUrls.map((url) => (
                      <div key={url} className="relative min-w-[96px] h-24 rounded-2xl overflow-hidden group">
                        <img className="w-full h-full object-cover" src={url} alt="Device photo" />
                        <button
                          onClick={() => removePhoto(url)}
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"
                          type="button"
                        >
                          <Trash2 className="text-white h-5 w-5" />
                        </button>
                      </div>
                    ))}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => onUploadPhotos(e.target.files)}
                    />
                    <button
                      type="button"
                      onClick={onChoosePhotos}
                      disabled={isUploadingPhotos}
                      className="min-w-[96px] h-24 rounded-2xl border-2 border-dashed border-outline-variant flex flex-col items-center justify-center hover:bg-white/5 transition-colors disabled:opacity-60"
                    >
                      <Camera className="text-on-surface-variant h-6 w-6" />
                      <span className="text-[10px] uppercase font-bold mt-2">{isUploadingPhotos ? "Uploading" : "Upload"}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-12">
                {submitState === "error" && submitError && (
                  <div className="mb-6 bg-error/10 border border-error/20 rounded-2xl p-4">
                    <p className="text-sm font-bold text-error">{submitError}</p>
                  </div>
                )}
                {submitState === "saved" && (
                  <div className="mb-6 bg-primary/10 border border-primary/20 rounded-2xl p-4">
                    <p className="text-sm font-bold text-primary">Added to inventory ({location}).</p>
                  </div>
                )}
                <button
                  onClick={onAddToBatch}
                  disabled={submitState === "saving"}
                  className="w-full bg-gradient-to-r from-primary to-primary-container text-on-primary font-bold py-5 rounded-full flex items-center justify-center gap-3 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-60"
                >
                  <Save className="h-5 w-5" />
                  {submitState === "saving" ? "SAVING..." : "ADD TO CURRENT BATCH"}
                </button>
              </div>
            </motion.section>
          </div>

          {/* Right Column: Visualizer & Metrics */}
          <div className="col-span-12 lg:col-span-5 flex flex-col gap-8">
            <motion.section 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-surface-container-high rounded-xl p-8 border border-white/5 flex flex-col h-full inner-glow"
            >
              <h3 className="text-xl font-bold mb-6">Inflow Summary</h3>

              <div className="space-y-6">
                <div className="bg-white/5 p-6 rounded-2xl border border-white/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Current Batch</p>
                      <p className="text-lg font-black text-white mt-1">{currentBatch?.name || currentBatch?.code || "None Selected"}</p>
                      <p className="text-xs font-bold text-on-surface-variant mt-1">{currentBatch?.origin || "—"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Items</p>
                      <p className="text-3xl font-black text-primary mt-1">{currentBatch?.count ?? 0}</p>
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mt-1">
                        {currentBatch?.expectedCount ? `Expected: ${currentBatch.expectedCount}` : "Expected: —"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white/5 p-6 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Selected Device</p>
                  <div className="mt-4 flex gap-5">
                    <div className="w-24 h-24 rounded-2xl bg-surface-container-low border border-white/10 overflow-hidden flex items-center justify-center">
                      {deviceImageUrl ? (
                        <img className="w-full h-full object-cover" src={deviceImageUrl} alt="Device" />
                      ) : (
                        <Smartphone className="h-8 w-8 text-on-surface-variant" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-black text-lg truncate">
                        {deviceInfo ? `${deviceInfo.brand} ${deviceInfo.model}` : "No device selected"}
                      </p>
                      <p className="text-xs font-bold text-on-surface-variant mt-1 truncate">
                        {[selectedStorage, selectedRam].filter(Boolean).join(" • ") || "—"}
                      </p>
                      <p className="text-xs font-bold text-on-surface-variant mt-1 truncate">{deviceBaseSpecs || "—"}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white/5 p-6 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Pricing</p>
                  <div className="mt-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-on-surface-variant">Quantity</span>
                      <span className="text-sm font-black text-white">{quantityNumber}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-on-surface-variant">Estimated Cost</span>
                      <span className="text-sm font-black text-white">
                        {estimatedGhsTotal ? `₵ ${estimatedGhsTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "₵ 0.00"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-on-surface-variant">Retail Price</span>
                      <span className="text-sm font-black text-primary">
                        {retailTotal ? `₵ ${retailTotal.toLocaleString()}` : "₵ 0.00"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {isCreateBatchOpen && (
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
              <button
                onClick={() => setIsCreateBatchOpen(false)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors"
                type="button"
              >
                <X className="h-6 w-6" />
              </button>

              <h2 className="text-2xl font-black text-white mb-2">Create Batch</h2>
              <p className="text-on-surface-variant text-sm mb-8">Create a batch manually before adding devices.</p>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Batch Name (Optional)</label>
                  <input
                    value={newBatchName}
                    onChange={(e) => setNewBatchName(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="e.g. April Shipment #2"
                    type="text"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Origin</label>
                  <select
                    value={newBatchOrigin}
                    onChange={(e) => setNewBatchOrigin(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name}
                      </option>
                    ))}
                    {warehouses.length === 0 ? <option value={newBatchOrigin}>{newBatchOrigin}</option> : null}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Expected Devices (Optional)</label>
                  <input
                    value={newBatchExpectedCount}
                    onChange={(e) => setNewBatchExpectedCount(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="e.g. 40"
                    type="number"
                  />
                </div>

                <button
                  onClick={onCreateBatch}
                  className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all"
                  type="button"
                >
                  Create Batch
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isEditBatchOpen && currentBatch && (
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
              <button
                onClick={() => setIsEditBatchOpen(false)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors"
                type="button"
              >
                <X className="h-6 w-6" />
              </button>

              <h2 className="text-2xl font-black text-white mb-2">Edit Batch</h2>
              <p className="text-on-surface-variant text-sm mb-8">{currentBatch.code}</p>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Batch Name (Optional)</label>
                  <input
                    value={editBatchName}
                    onChange={(e) => setEditBatchName(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="Batch name"
                    type="text"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Origin</label>
                  <select
                    value={editBatchOrigin}
                    onChange={(e) => setEditBatchOrigin(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name}
                      </option>
                    ))}
                    {warehouses.length === 0 ? <option value={editBatchOrigin}>{editBatchOrigin}</option> : null}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2 px-2">Expected Devices (Optional)</label>
                  <input
                    value={editBatchExpectedCount}
                    onChange={(e) => setEditBatchExpectedCount(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="e.g. 40"
                    type="number"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={onSaveBatchEdits}
                    className="flex-1 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all"
                    type="button"
                  >
                    Save Changes
                  </button>
                  <button
                    onClick={onDeleteCurrentBatch}
                    disabled={isDeletingBatch}
                    className="px-6 py-4 rounded-2xl bg-error/10 border border-error/20 text-error font-black uppercase tracking-widest text-xs hover:bg-error hover:text-white transition-all disabled:opacity-60"
                    type="button"
                  >
                    {isDeletingBatch ? "Deleting…" : "Delete"}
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
