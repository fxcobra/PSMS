"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useRef, useState } from "react";
import { InventoryStatus } from "@prisma/client";
import { searchInventory } from "@/app/actions/search";
import { addShopInventory, bulkAddShopInventory } from "@/app/actions/inventory";
import { listWarehouses } from "@/app/actions/warehouse";
import { Plus, Search, CheckCircle2, AlertCircle, Upload, Smartphone, X } from "lucide-react";
import { CONDITION_GRADES } from "@/lib/grades";
import * as XLSX from "xlsx";

export default function AgentInventoryPage() {
  const { isSidebarMinimized } = useConfig();

  const [query, setQuery] = useState("");
  const [filterBrand, setFilterBrand] = useState("All Brands");
  const [filterCategory, setFilterCategory] = useState("All Categories");
  const [filterGrade, setFilterGrade] = useState("All Grades");
  const [filterStorage, setFilterStorage] = useState("All Storage");
  const [filterRam, setFilterRam] = useState("All RAM");
  const [filterLocation, setFilterLocation] = useState("All Locations");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);
  const [take] = useState(20);
  const [total, setTotal] = useState(0);
  const [rows, setRows] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string }>>([]);
  const [conditionGrades, setConditionGrades] = useState<string[]>(() => [...(CONDITION_GRADES as readonly string[])]);

  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<any[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(false);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [specs, setSpecs] = useState("");
  const [storage, setStorage] = useState("");
  const [ram, setRam] = useState("");
  const [grade, setGrade] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [location, setLocation] = useState("Kumasi Hub");
  const [image, setImage] = useState("");
  const [imageList, setImageList] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [isDropActive, setIsDropActive] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const refresh = async (nextPage?: number) => {
    setIsLoading(true);
    const r = await searchInventory({
      query: query.trim() || undefined,
      brand: filterBrand,
      category: filterCategory,
      grade: filterGrade,
      storage: filterStorage,
      ram: filterRam,
      location: filterLocation,
      status: [InventoryStatus.GHANA_HUB],
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      take,
      page: nextPage ?? page,
    } as any);
    if (!r.success) {
      setRows([]);
      setTotal(0);
      setIsLoading(false);
      return;
    }
    setRows(r.data as any);
    setTotal(Number((r as any).total || 0));
    setPage(Number((r as any).page || (nextPage ?? page)));
    setIsLoading(false);
  };

  useEffect(() => {
    const t = setTimeout(() => refresh(1), 350);
    return () => clearTimeout(t);
  }, [query, filterBrand, filterCategory, filterGrade, filterStorage, filterRam, filterLocation, minPrice, maxPrice]);

  useEffect(() => {
    refresh(page);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [r, cfg] = await Promise.all([
        listWarehouses(),
        fetch("/api/public-config", { cache: "no-store" }).then((x) => x.json()).catch(() => null),
      ]);
      if (!mounted) return;
      if (!r.success) {
        setWarehouses([]);
      } else {
        const list = ((r.data as any) || []).map((w: any) => ({ id: w.id, name: w.name }));
        setWarehouses(list);
        if (!location && list[0]?.name) setLocation(list[0].name);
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

  useEffect(() => {
    const q = catalogQuery.trim();
    if (!q) {
      setCatalogResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setIsCatalogLoading(true);
      try {
        const res = await fetch(`/api/mobile-specs/search?q=${encodeURIComponent(q)}`).then((r) => r.json());
        setCatalogResults(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
      } catch {
        setCatalogResults([]);
      }
      setIsCatalogLoading(false);
    }, 350);
    return () => clearTimeout(t);
  }, [catalogQuery]);

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of rows) {
      const b = String(p?.brand || "").trim();
      if (b) set.add(b);
    }
    return ["All Brands", ...Array.from(set).sort()];
  }, [rows]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of rows) {
      const c = String(p?.category || "").trim();
      if (c) set.add(c);
    }
    return ["All Categories", ...Array.from(set).sort()];
  }, [rows]);

  const gradeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of rows) {
      const g = String(p?.grade || "").trim();
      if (g) set.add(g);
    }
    return ["All Grades", ...Array.from(set).sort()];
  }, [rows]);

  const storageOptions = useMemo(() => ["64GB", "128GB", "256GB", "512GB", "1TB"], []);
  const ramOptions = useMemo(() => ["4GB", "6GB", "8GB", "12GB", "16GB"], []);
  const gradeSelectOptions = useMemo(() => ["Select grade", ...conditionGrades], [conditionGrades]);
  const importGradesText = useMemo(() => conditionGrades.join(" • "), [conditionGrades]);
  const importLocations = useMemo(
    () => warehouses.map((w) => String(w?.name || "").trim()).filter(Boolean),
    [warehouses]
  );
  const importLocationsText = useMemo(
    () => (importLocations.length ? importLocations : ["Kumasi Hub"]).join(" • "),
    [importLocations]
  );

  const downloadImportTemplate = () => {
    const headers = [
      "Name",
      "Brand",
      "Category",
      "Specs",
      "Storage",
      "RAM",
      "Grade",
      "Retail Price (GHS)",
      "Quantity",
      "Location",
      "Image",
      "Images",
    ];
    const sample = {
      Name: "Apple iPhone 13 Pro Max",
      Brand: "Apple",
      Category: "Smartphones",
      Specs: "iOS • A15 Bionic • 6.7\"",
      Storage: "256GB",
      RAM: "6GB",
      Grade: "MINT CONDITION",
      "Retail Price (GHS)": 9999,
      Quantity: 1,
      Location: "Kumasi Hub",
      Image: "",
      Images: "",
    } as any;
    const ws = XLSX.utils.json_to_sheet([sample], { header: headers });
    XLSX.utils.sheet_add_aoa(ws, [headers], { origin: "A1" });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ShopStock");
    const referenceRows = conditionGrades.map((g, i) => ({
      Grade: g,
      Location: (importLocations.length ? importLocations : ["Kumasi Hub"])[i] || "",
    }));
    const refWs = XLSX.utils.json_to_sheet(referenceRows.length ? referenceRows : [{ Grade: "", Location: "" }], {
      header: ["Grade", "Location"],
    });
    XLSX.utils.sheet_add_aoa(refWs, [["Grade", "Location"]], { origin: "A1" });
    XLSX.utils.book_append_sheet(wb, refWs, "Reference");
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shop-stock-import-template.xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const normalizeHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, "").trim();

  const parseImportFile = async (file: File) => {
    const name = String(file.name || "").toLowerCase();
    const wb = name.endsWith(".csv")
      ? XLSX.read(await file.text(), { type: "string" })
      : XLSX.read(await file.arrayBuffer(), { type: "array" });
    const sheetName = wb.SheetNames[0];
    const ws = wb.Sheets[sheetName];
    const raw = XLSX.utils.sheet_to_json(ws, { defval: "" }) as any[];
    if (!raw.length) throw new Error("The file is empty.");

    const rows = raw.map((r) => {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(r)) {
        out[normalizeHeader(String(k))] = v;
      }
      return out;
    });

    const required = ["Name", "Brand", "Category", "Specs", "Grade", "Retail Price (GHS)", "Quantity"];
    for (const k of required) {
      if (!(normalizeHeader(k) in rows[0])) throw new Error(`Missing column: ${k}`);
    }

    const mapped = rows.map((r, idx) => {
      const get = (key: string) => r[normalizeHeader(key)];
      const name = String(get("Name") || "").trim();
      const brand = String(get("Brand") || "").trim();
      const category = String(get("Category") || "").trim();
      const specs = String(get("Specs") || "").trim();
      const storage = String(get("Storage") || "").trim();
      const ram = String(get("RAM") || "").trim();
      const gradeIn = String(get("Grade") || "").trim().toUpperCase();
      const price = Number(String(get("Retail Price (GHS)") ?? "").replace(/,/g, ""));
      const quantity = Number(String(get("Quantity") ?? "").replace(/,/g, ""));
      const locationIn = String(get("Location") || "").trim();
      const image = String(get("Image") || "").trim();
      const imagesRaw = String(get("Images") || "").trim();
      const images = imagesRaw
        ? imagesRaw
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        : [];

      const gradeValue = conditionGrades.find((g) => g.toUpperCase() === gradeIn) || null;
      const allowedLocations = warehouses.map((w) => String(w?.name || "").trim()).filter(Boolean);
      const locationValue =
        !locationIn
          ? undefined
          : allowedLocations.find((l) => l.toLowerCase() === locationIn.toLowerCase()) || null;

      if (!name) throw new Error(`Row ${idx + 2}: Name is required.`);
      if (!brand) throw new Error(`Row ${idx + 2}: Brand is required.`);
      if (!category) throw new Error(`Row ${idx + 2}: Category is required.`);
      if (!specs) throw new Error(`Row ${idx + 2}: Specs is required.`);
      if (!gradeValue)
        throw new Error(
          `Row ${idx + 2}: Invalid Grade. Allowed: ${conditionGrades.join(", ")}`
        );
      if (locationIn && !allowedLocations.length)
        throw new Error(`Row ${idx + 2}: Locations are still loading. Please wait and try again.`);
      if (locationIn && !locationValue)
        throw new Error(
          `Row ${idx + 2}: Invalid Location. Allowed: ${allowedLocations.join(", ")}`
        );
      if (!Number.isFinite(price) || price <= 0) throw new Error(`Row ${idx + 2}: Retail Price (GHS) must be > 0.`);
      if (!Number.isFinite(quantity) || quantity <= 0) throw new Error(`Row ${idx + 2}: Quantity must be > 0.`);

      const finalImages = images.length ? images : image ? [image] : undefined;
      const finalImage = image || (Array.isArray(finalImages) && finalImages.length ? finalImages[0] : "");

      return {
        name,
        brand,
        category,
        specs,
        storage: storage || undefined,
        ram: ram || undefined,
        price,
        quantity: Math.floor(quantity),
        grade: gradeValue as any,
        location: locationValue || undefined,
        image: finalImage || undefined,
        images: finalImages,
      };
    });

    return mapped;
  };

  const runBulkImport = async (file: File) => {
    setIsImporting(true);
    setStatusText(null);
    setErrorText(null);
    try {
      const rows = await parseImportFile(file);
      const res = await bulkAddShopInventory({ rows });
      if (!res.success) {
        setErrorText(typeof (res as any).error === "string" ? (res as any).error : "Import failed");
        setIsImporting(false);
        return;
      }
      setStatusText(`Imported ${(res as any).data?.count || rows.length} item(s)`);
      await refresh(1);
      setIsBulkImportOpen(false);
    } catch (err: any) {
      setErrorText(err?.message || "Import failed");
    }
    setIsImporting(false);
  };

  const storageFilterOptions = useMemo(() => ["All Storage", ...storageOptions], [storageOptions]);
  const ramFilterOptions = useMemo(() => ["All RAM", ...ramOptions], [ramOptions]);
  const locationFilterOptions = useMemo(
    () => ["All Locations", ...warehouses.map((w) => w.name).filter(Boolean)],
    [warehouses]
  );

  const maxPage = useMemo(() => Math.max(1, Math.ceil(total / take)), [total, take]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-16 px-6 lg:pr-8 transition-all duration-500`}>
        <div className="max-w-[1800px] mx-auto grid grid-cols-1 xl:grid-cols-3 gap-8">
          <section className="xl:col-span-1 glass-card rounded-2xl border border-white/5 p-6">
            <h1 className="text-2xl font-black text-white">Shop Inventory</h1>
            <p className="text-sm text-on-surface-variant mt-2">Add products available in the physical shop (Ghana Hub).</p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setIsBulkImportOpen(true)}
                className="bg-primary text-on-primary font-bold py-3 px-4 rounded-xl shadow-lg hover:brightness-110 active:scale-95 transition-all text-sm text-center disabled:opacity-60"
                type="button"
                disabled={isImporting}
              >
                {isImporting ? "Importing…" : "Bulk Import"}
              </button>
              <button
                onClick={downloadImportTemplate}
                className="bg-surface-container-highest border border-white/10 font-bold py-3 px-4 rounded-xl hover:bg-primary/10 hover:text-primary transition-all text-sm"
                type="button"
              >
                Download Sample
              </button>
            </div>

            {statusText ? (
              <div className="mt-6 bg-primary/10 border border-primary/20 rounded-2xl p-4 flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                <p className="text-sm font-bold text-primary">{statusText}</p>
              </div>
            ) : null}

            {errorText ? (
              <div className="mt-6 bg-error/10 border border-error/20 rounded-2xl p-4 flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-error" />
                <p className="text-sm font-bold text-error">{errorText}</p>
              </div>
            ) : null}

            <div className="mt-6 space-y-3">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Pull Specs</p>
                <div className="mt-3 relative">
                  <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <input
                    value={catalogQuery}
                    onChange={(e) => setCatalogQuery(e.target.value)}
                    className="w-full bg-surface-container-high border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="Search phone model…"
                  />
                </div>
                {isCatalogLoading ? <p className="mt-3 text-[10px] text-on-surface-variant font-bold">Searching…</p> : null}
                {catalogResults.length > 0 ? (
                  <div className="mt-3 max-h-[220px] overflow-y-auto rounded-xl border border-white/10">
                    {catalogResults.slice(0, 15).map((x: any) => (
                      <button
                        key={x.slug || x.detail_url || x.url || x.name || `${x.brand}-${x.model}`}
                        onClick={async () => {
                          try {
                            const slug = String(x.slug || "").trim();
                            if (!slug) return;
                            const payload = await fetch(`/api/mobile-specs/phone/${encodeURIComponent(slug)}`).then((r) => r.json());
                            const model = String(payload?.model || x.model || "").trim();
                            const br = String(payload?.brand || x.brand || "").trim();
                            const os = String(payload?.os || "").trim();
                            const img = String(payload?.imageUrl || "").trim();
                            const storageText =
                              String(payload?.storage || payload?.specifications?.Memory?.Internal || "").trim();
                            const chipset = String(payload?.specifications?.Platform?.Chipset || "").trim();
                            const screen = String(payload?.specifications?.Display?.Size || "").trim();
                            const nextSpecs = [os, chipset, screen].filter(Boolean).join(" • ") || specs;

                            setName(model || name);
                            const fallbackBrand = String(x?.name || "").trim().split(" ")[0] || "";
                            setBrand(br || fallbackBrand || brand);
                            setCategory(String(payload?.specifications?.Misc?.Models || category || "").trim() || category);
                            setSpecs(nextSpecs);
                            const parsed = storageText.match(/(\d+)\s*GB/i);
                            if (parsed?.[1]) setStorage(`${parsed[1]}GB`);
                            const ramParsed = storageText.match(/(\d+)\s*GB\s*RAM/i);
                            if (ramParsed?.[1]) setRam(`${ramParsed[1]}GB`);
                            if (img) {
                              setImage(img);
                              setImageList([img]);
                            }
                            setCatalogResults([]);
                            setCatalogQuery(model || String(x.name || "").trim() || "");
                          } catch {
                          }
                        }}
                        className="w-full px-4 py-3 border-b border-white/5 hover:bg-white/5 transition-all text-left"
                        type="button"
                      >
                        <p className="text-white font-black text-sm">{String(x.name || `${x.brand || ""} ${x.model || ""}`).trim() || "Phone"}</p>
                        <p className="text-xs text-on-surface-variant font-bold">{x.slug || x.detail_url || x.url || "—"}</p>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Name" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Brand" />
                <input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Category" />
              </div>
              <input value={specs} onChange={(e) => setSpecs(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Specs" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select value={storage} onChange={(e) => setStorage(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="" className="bg-surface">Storage (required)</option>
                  {storageOptions.map((o) => <option key={o} value={o} className="bg-surface">{o}</option>)}
                </select>
                <select value={ram} onChange={(e) => setRam(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="" className="bg-surface">RAM (required)</option>
                  {ramOptions.map((o) => <option key={o} value={o} className="bg-surface">{o}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select value={grade} onChange={(e) => setGrade(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                  {gradeSelectOptions.map((o) => (
                    <option key={o} value={o === "Select grade" ? "" : o} className="bg-surface">
                      {o === "Select grade" ? "Grade (required)" : o}
                    </option>
                  ))}
                </select>
                <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="IMEI/Identifier (optional)" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={price} onChange={(e) => setPrice(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Price (GHS)" inputMode="decimal" />
                <input value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Quantity" type="number" min={1} step={1} inputMode="numeric" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select value={location} onChange={(e) => setLocation(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                  {warehouses.map((w) => <option key={w.id} value={w.name} className="bg-surface">{w.name}</option>)}
                  {warehouses.length === 0 ? <option value={location} className="bg-surface">{location || "Kumasi Hub"}</option> : null}
                </select>
                <div className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-2 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Image (optional)</p>
                    <p className="text-xs text-white truncate">{imageList.length ? `${imageList.length} image(s)` : image || "—"}</p>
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
                          const r = await fetch("/api/uploads?folder=inventory", { method: "POST", body: form }).then((r) => r.json());
                          const urls = Array.isArray(r?.urls) ? (r.urls as any[]).map((u) => String(u || "")).filter(Boolean) : [];
                          if (urls.length === 0) throw new Error("Upload failed");
                          setImageList((prev) => Array.from(new Set([...prev, ...urls])).slice(0, 10));
                          if (!image) setImage(urls[0]);
                        } catch (err: any) {
                          setErrorText(err?.message || "Upload failed");
                        }
                        setIsUploading(false);
                      }}
                    />
                  </label>
                </div>
              </div>

              <button
                onClick={async () => {
                  setIsSaving(true);
                  setStatusText(null);
                  setErrorText(null);
                  if (!brand.trim()) {
                    setErrorText("Brand is required.");
                    setIsSaving(false);
                    return;
                  }
                  if (!storage.trim() || !ram.trim()) {
                    setErrorText("Storage and RAM are required.");
                    setIsSaving(false);
                    return;
                  }
                  if (!grade.trim()) {
                    setErrorText("Condition grade is required.");
                    setIsSaving(false);
                    return;
                  }
                  const p = Number(price);
                  const q = Number(quantity || 1);
                  if (!Number.isFinite(p) || p <= 0) {
                    setErrorText("Retail price (GHS) is required.");
                    setIsSaving(false);
                    return;
                  }
                  if (!Number.isFinite(q) || q <= 0) {
                    setErrorText("Quantity is required.");
                    setIsSaving(false);
                    return;
                  }
                  const res = await addShopInventory({
                    name,
                    brand,
                    category,
                    specs,
                    storage: storage || undefined,
                    ram: ram || undefined,
                    price: p,
                    grade,
                    identifier: identifier.trim() || undefined,
                    quantity: q,
                    location: location || undefined,
                    image: (imageList[0] || image).trim() || undefined,
                    images: imageList.length ? imageList : image.trim() ? [image.trim()] : undefined,
                  } as any);
                  setIsSaving(false);
                  if (!res.success) {
                    setErrorText(typeof (res as any).error === "string" ? (res as any).error : "Failed to add");
                    return;
                  }
                  setStatusText("Product added to shop inventory");
                  setName("");
                  setBrand("");
                  setCategory("");
                  setSpecs("");
                  setStorage("");
                  setRam("");
                  setGrade("");
                  setIdentifier("");
                  setPrice("");
                  setQuantity("1");
                  setImage("");
                  setImageList([]);
                  await refresh(1);
                }}
                disabled={isSaving}
                className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                type="button"
              >
                <Plus className="h-5 w-5" />
                {isSaving ? "Saving…" : "Add Product"}
              </button>
            </div>
          </section>

          <section className="xl:col-span-2 glass-card rounded-2xl border border-white/5 p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-white">Available Stock (Ghana Hub)</h2>
                <p className="text-xs text-on-surface-variant font-bold mt-1">{total} items</p>
              </div>
              <div className="relative w-full md:w-[420px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Search name / IMEI / specs…"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <select value={filterBrand} onChange={(e) => setFilterBrand(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {brandOptions.map((b) => <option key={b} value={b} className="bg-surface">{b}</option>)}
              </select>
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {categoryOptions.map((c) => <option key={c} value={c} className="bg-surface">{c}</option>)}
              </select>
              <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {gradeOptions.map((g) => <option key={g} value={g} className="bg-surface">{g}</option>)}
              </select>
              <select value={filterStorage} onChange={(e) => setFilterStorage(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {storageFilterOptions.map((s) => <option key={s} value={s} className="bg-surface">{s}</option>)}
              </select>
              <select value={filterRam} onChange={(e) => setFilterRam(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {ramFilterOptions.map((r) => <option key={r} value={r} className="bg-surface">{r}</option>)}
              </select>
              <select value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30">
                {locationFilterOptions.map((l) => <option key={l} value={l} className="bg-surface">{l}</option>)}
              </select>
              <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Min ₵" inputMode="decimal" />
              <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="w-full bg-surface-container-high border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30" placeholder="Max ₵" inputMode="decimal" />
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[860px] text-left">
                <thead className="bg-white/5">
                  <tr className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">
                    <th className="px-6 py-4">Product</th>
                    <th className="px-6 py-4">IMEI</th>
                    <th className="px-6 py-4">Qty</th>
                    <th className="px-6 py-4 text-right">Price</th>
                    <th className="px-6 py-4">Location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoading ? (
                    <tr><td className="px-6 py-8 text-on-surface-variant font-bold" colSpan={5}>Loading…</td></tr>
                  ) : rows.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-6 py-4">
                        <p className="text-white font-black">{p.name}</p>
                        <p className="text-xs text-on-surface-variant font-bold">{p.brand} • {p.category}</p>
                      </td>
                      <td className="px-6 py-4 text-xs text-on-surface-variant font-mono font-bold">{p.identifier || "—"}</td>
                      <td className="px-6 py-4 text-sm text-white font-black">{Number(p.quantity || 0)}</td>
                      <td className="px-6 py-4 text-right text-sm text-primary font-black">₵ {Number(p.price || 0).toLocaleString()}</td>
                      <td className="px-6 py-4 text-xs text-on-surface-variant font-bold">{p.location || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex items-center justify-between">
              <p className="text-xs text-on-surface-variant font-bold">Page {page} of {maxPage}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => refresh(Math.max(1, page - 1))}
                  disabled={page <= 1}
                  className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Prev
                </button>
                <button
                  onClick={() => refresh(Math.min(maxPage, page + 1))}
                  disabled={page >= maxPage}
                  className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {isBulkImportOpen ? (
        <div className="fixed inset-0 z-50">
          <button
            onClick={() => setIsBulkImportOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-lg"
            type="button"
          />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl glass-card rounded-2xl border border-outline-variant/30 premium-shadow p-6 md:p-8 relative">
              <button
                onClick={() => setIsBulkImportOpen(false)}
                className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center"
                type="button"
              >
                <X className="h-5 w-5 text-on-surface-variant" />
              </button>

              <div className="pr-12">
                <p className="text-[10px] font-black uppercase tracking-widest text-primary">Bulk Import</p>
                <h2 className="text-2xl font-black text-on-surface mt-1">Shop Stock</h2>
                <p className="text-sm text-on-surface-variant font-bold mt-2">
                  Upload an Excel or CSV file. Grade and Location must match allowed values.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                <button
                  onClick={downloadImportTemplate}
                  className="w-full bg-surface-container-highest border border-outline-variant/30 font-black py-3 px-4 rounded-xl hover:bg-primary/10 hover:text-primary transition-all text-sm"
                  type="button"
                >
                  Download Sample
                </button>
                <button
                  onClick={() => importFileRef.current?.click()}
                  className="w-full bg-primary text-on-primary font-black py-3 px-4 rounded-xl hover:brightness-110 active:scale-95 transition-all text-sm disabled:opacity-60"
                  type="button"
                  disabled={isImporting}
                >
                  Choose File
                </button>
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".xlsx,.csv"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    await runBulkImport(f);
                    (e.target as any).value = "";
                  }}
                />
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDropActive(true);
                }}
                onDragLeave={() => setIsDropActive(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setIsDropActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (!f) return;
                  await runBulkImport(f);
                }}
                className={`mt-4 rounded-2xl border border-dashed p-6 flex items-center justify-center text-center transition-all ${
                  isDropActive
                    ? "border-primary bg-primary/10"
                    : "border-outline-variant/30 bg-surface-container/40"
                }`}
              >
                <div className="space-y-2">
                  <Upload className="h-6 w-6 text-primary mx-auto" />
                  <p className="text-sm font-black text-on-surface">Drop file here</p>
                  <p className="text-xs text-on-surface-variant font-bold">Supported: .xlsx, .csv</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-outline-variant/30 bg-surface-container/40 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Allowed Grades</p>
                  <div className="text-xs text-on-surface-variant font-bold leading-relaxed max-h-24 overflow-auto">
                    {importGradesText}
                  </div>
                </div>
                <div className="rounded-2xl border border-outline-variant/30 bg-surface-container/40 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-2">Allowed Locations</p>
                  <div className="text-xs text-on-surface-variant font-bold leading-relaxed max-h-24 overflow-auto">
                    {importLocations.length ? importLocationsText : "Loading locations…"}
                  </div>
                </div>
              </div>

              {statusText ? (
                <div className="mt-6 bg-primary/10 border border-primary/20 rounded-2xl p-4 flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  <p className="text-sm font-bold text-primary">{statusText}</p>
                </div>
              ) : null}

              {errorText ? (
                <div className="mt-4 bg-error/10 border border-error/20 rounded-2xl p-4 flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-error" />
                  <p className="text-sm font-bold text-error">{errorText}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

