"use client";

import { useConfig } from "@/context/ConfigContext";
import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { Search, ShoppingBag, Truck, ShoppingCart, Eye, ArrowUp, X, Trash2, Globe, Zap, SlidersHorizontal, Instagram, Twitter, Facebook, MessageCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { searchInventory } from "@/app/actions/search";
import { InventoryStatus, StorefrontOrderMode } from "@prisma/client";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

type StoreProduct = {
  id: string;
  name: string;
  brand: string;
  category: string;
  specs: string;
  price: number;
  grade: string;
  status: InventoryStatus;
  quantity?: number | null;
  location: string | null;
  image: string | null;
};

type CartItem = {
  id: string;
  quantity: number;
};

export default function Storefront() {
  const { systemName, isSidebarMinimized, storefrontFooterText, storefrontSocials } = useConfig();
  const router = useRouter();
  const { data: session } = useSession();
  const [storefrontOrderMode, setStorefrontOrderMode] = useState<StorefrontOrderMode>(StorefrontOrderMode.ONLINE);
  const [callToOrderDetails, setCallToOrderDetails] = useState("");
  const [activeTab, setActiveTab] = useState("Available Now");
  const [selectedBrand, setSelectedBrand] = useState("All Brands");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  const [searchQuery, setSearchQuery] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [preorderItems, setPreorderItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkoutState, setCheckoutState] = useState("idle");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [expandedPreorderDetails, setExpandedPreorderDetails] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/public-config", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        const mode = json?.data?.storefront?.storefrontOrderMode as StorefrontOrderMode | undefined;
        const details = String(json?.data?.storefront?.callToOrderDetails || "");
        if (!active) return;
        if (mode === StorefrontOrderMode.ONLINE || mode === StorefrontOrderMode.CALL || mode === StorefrontOrderMode.DISABLED) {
          setStorefrontOrderMode(mode);
        }
        setCallToOrderDetails(details);
      } catch {
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== "cart") return;
      try {
        const raw = localStorage.getItem("cart");
        const parsed = raw ? JSON.parse(raw) : [];
        setCart(Array.isArray(parsed) ? (parsed as any) : []);
      } catch {
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("cart");
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        const mapped = parsed
          .map((x: any) => ({
            id: String(x?.id || ""),
            quantity: Math.max(1, Number(x?.quantity || x?.qty || 1)),
          }))
          .filter((x: any) => x.id);
        setCart(mapped);
      } else {
        setCart([]);
      }
    } catch (e) {
      setCart([]);
    }
    setCartLoaded(true);
  }, []);

  useEffect(() => {
    if (!cartLoaded) return;
    try {
      localStorage.setItem("cart", JSON.stringify(cart));
    } catch (e) {
    }
  }, [cart, cartLoaded]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const addToCart = (p: StoreProduct) => {
    if (storefrontOrderMode === StorefrontOrderMode.DISABLED) {
      setCheckoutState("error");
      setCheckoutError("Online ordering is currently disabled.");
      return;
    }
    setCart((prev) => {
      const found = prev.find((x) => x.id === p.id);
      const max = Math.max(1, Number(p.quantity || 1));
      if (found) {
        return prev.map((x) => (x.id === p.id ? { ...x, quantity: Math.min(max, x.quantity + 1) } : x));
      }
      return [...prev, { id: p.id, quantity: 1 }];
    });
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((x) => x.id !== id));
  };

  const isPreorderTab = activeTab === "New Preorders";

  const filterBase = useMemo(() => {
    return isPreorderTab ? preorderItems : products;
  }, [isPreorderTab, preorderItems, products]);

  const brands = useMemo(() => {
    const set = new Set(filterBase.map((p: any) => p.brand).filter(Boolean));
    return ["All Brands", ...Array.from(set).sort()];
  }, [filterBase]);

  const categories = useMemo(() => {
    const set = new Set(filterBase.map((p: any) => p.category).filter(Boolean));
    return ["All Categories", ...Array.from(set).sort()];
  }, [filterBase]);

  const grades = useMemo(() => {
    const set = new Set(filterBase.map((p: any) => p.grade).filter(Boolean));
    return ["All Grades", ...Array.from(set).sort()];
  }, [filterBase]);

  useEffect(() => {
    if (!isPreorderTab) return;
    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const res = await fetch(`/api/preorder-showcase/public?take=60`, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!isMounted) return;
        if (!json?.success) {
          setPreorderItems([]);
          setLoadError(typeof json?.error === "string" ? json.error : "Failed to load preorders");
          setIsLoading(false);
          return;
        }
        setPreorderItems((json.data as any[]) || []);
        setIsLoading(false);
      } catch {
        if (!isMounted) return;
        setPreorderItems([]);
        setLoadError("Failed to load preorders");
        setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [isPreorderTab]);

  const visiblePreorders = useMemo(() => {
    let list = Array.isArray(preorderItems) ? [...preorderItems] : [];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p: any) => {
        const hay = `${p?.name || ""} ${p?.brand || ""} ${p?.category || ""} ${p?.specs || ""} ${p?.grade || ""}`.toLowerCase();
        return hay.includes(q);
      });
    }
    if (selectedBrand !== "All Brands") list = list.filter((p: any) => String(p?.brand || "") === selectedBrand);
    if (selectedCategory !== "All Categories") list = list.filter((p: any) => String(p?.category || "") === selectedCategory);
    if (selectedGrade !== "All Grades") list = list.filter((p: any) => String(p?.grade || "") === selectedGrade);
    if (minPrice.trim()) {
      const min = Number(minPrice);
      if (Number.isFinite(min)) list = list.filter((p: any) => p?.price != null && Number(p.price) >= min);
    }
    if (maxPrice.trim()) {
      const max = Number(maxPrice);
      if (Number.isFinite(max)) list = list.filter((p: any) => p?.price != null && Number(p.price) <= max);
    }
    return list;
  }, [preorderItems, searchQuery, selectedBrand, selectedCategory, selectedGrade, minPrice, maxPrice]);

  useEffect(() => {
    if (isPreorderTab) return;
    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);

    const t = setTimeout(async () => {
      const result = await searchInventory({
        query: searchQuery || undefined,
        brand: selectedBrand,
        category: selectedCategory,
        grade: selectedGrade,
        status: [InventoryStatus.GHANA_HUB],
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
      });

      if (!isMounted) return;

      if (!result.success) {
        setProducts([]);
        setLoadError(typeof result.error === "string" ? result.error : "Failed to load products");
        setIsLoading(false);
        return;
      }

      setProducts(result.data as StoreProduct[]);
      setIsLoading(false);
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(t);
    };
  }, [isPreorderTab, searchQuery, selectedBrand, selectedCategory, selectedGrade, minPrice, maxPrice]);

  useEffect(() => {
    if (isPreorderTab) setIsCartOpen(false);
  }, [isPreorderTab]);

  const contactLink = useMemo(() => {
    const s = storefrontSocials as any;
    return String(s?.whatsapp || s?.website || s?.facebook || s?.instagram || s?.x || "").trim();
  }, [storefrontSocials]);

  const startCheckout = async (product: StoreProduct) => {
    if (storefrontOrderMode !== StorefrontOrderMode.ONLINE) {
      setCheckoutState("error");
      if (storefrontOrderMode === StorefrontOrderMode.CALL) {
        setCheckoutError(callToOrderDetails ? `Online ordering is disabled. Call to order: ${callToOrderDetails}` : "Online ordering is disabled. Call to order.");
      } else {
        setCheckoutError("Online ordering is currently disabled.");
      }
      return;
    }
    setCheckoutState("starting");
    setCheckoutError(null);

    const url = `/checkout?productId=${encodeURIComponent(product.id)}`;
    if (!session?.user?.id) {
      router.push(`/auth/login?from=${encodeURIComponent(url)}`);
      setCheckoutState("idle");
      return;
    }
    router.push(url);
  };

  const FiltersPanel = ({ isInModal }: { isInModal?: boolean }) => (
    <div className={`${isInModal ? "glass-card rounded-3xl p-6" : "glass-card rounded-[2.5rem] p-8 sticky top-32"} space-y-8 ${isInModal ? "" : "border-l-4 border-primary/30"}`}>
      <div className="flex items-center gap-3 mb-2">
        <div className="w-1 h-6 bg-primary rounded-full" />
        <h3 className="text-sm font-black uppercase tracking-[0.2em] text-primary">Filters</h3>
      </div>

      <div className="space-y-6">
        <div className="space-y-3">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Brand</label>
          <div className="flex flex-col gap-2">
            {brands.map((brand) => (
              <button
                key={brand}
                onClick={() => setSelectedBrand(brand)}
                className={`text-left px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                  selectedBrand === brand ? "bg-primary/10 text-primary border border-primary/20" : "text-on-surface-variant hover:bg-white/5 hover:text-white"
                }`}
                type="button"
              >
                {brand}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Category</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full bg-surface-container border border-white/10 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all appearance-none cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Condition Grade</label>
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="w-full bg-surface-container border border-white/10 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all appearance-none cursor-pointer"
          >
            {grades.map((grade) => (
              <option key={grade} value={grade}>
                {grade}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant px-2">Price Range (GHS)</label>
          <div className="grid grid-cols-2 gap-3">
            <input
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              type="number"
              placeholder="Min"
              className="w-full bg-surface-container border border-white/10 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all"
            />
            <input
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              type="number"
              placeholder="Max"
              className="w-full bg-surface-container border border-white/10 rounded-2xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/40 transition-all"
            />
          </div>
        </div>

        <div className="pt-4">
          <button
            onClick={() => {
              setSelectedBrand("All Brands");
              setSelectedCategory("All Categories");
              setSelectedGrade("All Grades");
              setSearchQuery("");
              setMinPrice("");
              setMaxPrice("");
            }}
            className="w-full py-4 rounded-xl border border-white/5 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:text-white hover:bg-white/5 transition-all"
            type="button"
          >
            Reset All Filters
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-surface text-on-surface font-body selection:bg-primary selection:text-on-primary-container min-h-screen relative">
      {/* Hero Atmospheric Gradient Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] bg-primary/10 blur-[120px] rounded-full" />
        <div className="absolute top-[30%] -right-[10%] w-[50%] h-[50%] bg-secondary/10 blur-[120px] rounded-full" />
      </div>

      {/* TopAppBar */}
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      {/* Main Content */}
      <main
        className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-28 pb-12 px-4 md:px-8 lg:px-12 max-w-[1600px] mx-auto relative z-10 transition-all duration-500`}
      >
        {/* Updated Header with Search and Big Tabs */}
        <div className="flex flex-col gap-8 mb-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="inline-flex p-2 glass-card rounded-[2rem] gap-2 w-full lg:w-auto">
              {[
                { label: "Available Now", icon: ShoppingBag },
                { label: "New Preorders", icon: Truck }
              ].map((tab) => (
                <button
                  key={tab.label}
                  onClick={() => setActiveTab(tab.label)}
                  className={`flex-1 lg:flex-none flex items-center justify-center gap-2 sm:gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 lg:py-6 rounded-[1.5rem] text-[11px] sm:text-sm lg:text-xl font-black uppercase tracking-wider lg:tracking-widest transition-all duration-500 ${
                    activeTab === tab.label 
                      ? "bg-primary text-on-primary-container shadow-[0_0_40px_rgba(0,240,255,0.3)] scale-105" 
                      : "text-on-surface-variant hover:text-on-surface hover:bg-white/5"
                  }`}
                >
                  <tab.icon className={`h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6 ${activeTab === tab.label ? "animate-pulse" : ""}`} />
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 w-full lg:w-auto">
              <div className="relative w-full lg:w-[400px] group">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-5 w-5 text-on-surface-variant group-focus-within:text-primary transition-colors" />
              <input 
                type="text"
                placeholder="Search models, specs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-full py-5 pl-14 pr-8 text-lg font-bold outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary/40 transition-all placeholder:text-on-surface-variant/50"
              />
              </div>
              {!isPreorderTab ? (
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="relative w-14 h-14 rounded-full bg-surface-container-high border border-white/10 flex items-center justify-center hover:bg-white/5 transition-all"
                  type="button"
                  title="Cart"
                >
                  <ShoppingCart className="h-6 w-6 text-primary" />
                  {cart.length > 0 ? (
                    <span className="absolute -top-1 -right-1 min-w-6 h-6 px-2 rounded-full bg-primary text-on-primary text-[10px] font-black flex items-center justify-center border border-primary/30">
                      {cart.length}
                    </span>
                  ) : null}
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-12">
          {/* Sidebar Filters */}
          <aside className="hidden lg:block lg:w-80 shrink-0 space-y-8">
            <FiltersPanel />
          </aside>

          {/* Product Grid */}
          <div className="flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-8">
          <AnimatePresence mode="popLayout">
            {isPreorderTab
              ? visiblePreorders.map((p: any) => {
                  const img = String(
                    p?.image ||
                      (Array.isArray(p?.images) && p.images[0] ? p.images[0] : "") ||
                      ""
                  );
                  const hasContact = Boolean(contactLink);
                  const details = String(p?.description || "").trim();
                  const isExpanded = Boolean(expandedPreorderDetails[String(p.id || "")]);
                  const maxLen = 120;
                  const needsMore = details.length > maxLen;
                  const shown = !details
                    ? ""
                    : isExpanded || !needsMore
                      ? details
                      : `${details.slice(0, maxLen).trim()}…`;
                  return (
                    <motion.div
                      key={p.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ y: -12, scale: 1.02 }}
                      className="glass-card rounded-xl p-6 group transition-all duration-500 relative overflow-hidden premium-shadow flex flex-col h-full"
                    >
                      {isLoading && (
                        <div className="absolute inset-0 bg-black/30 backdrop-blur-sm z-30 flex items-center justify-center">
                          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                        </div>
                      )}
                      <div className="absolute top-6 right-6 z-20 bg-secondary/20 text-secondary border border-secondary/30 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest backdrop-blur-md shadow-lg">
                        Preorder
                      </div>
                      <div className="aspect-square mb-6 rounded-lg overflow-hidden bg-surface-container-low flex items-center justify-center relative pt-4">
                        {img ? (
                          <img
                            className="object-contain w-[80%] h-[80%] group-hover:scale-110 transition-transform duration-700"
                            src={img}
                            alt={p.name}
                          />
                        ) : (
                          <div className="w-[80%] h-[80%] rounded-xl border border-white/10 bg-white/5" />
                        )}
                      </div>
                      <div className="space-y-4 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-2 gap-2 sm:gap-4">
                            <div className="min-w-0">
                              <h3 className="text-lg sm:text-xl font-bold text-on-surface group-hover:text-primary transition-colors break-words">
                                {p.name}
                              </h3>
                              {details ? (
                                <div className="text-on-surface-variant text-xs font-medium break-words">
                                  <span className="whitespace-pre-wrap">{shown}</span>
                                  {needsMore ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedPreorderDetails((prev) => ({ ...prev, [String(p.id || "")]: !isExpanded }))
                                      }
                                      className="ml-2 text-primary font-black uppercase tracking-widest text-[10px]"
                                    >
                                      {isExpanded ? "Read Less" : "Read More..."}
                                    </button>
                                  ) : null}
                                </div>
                              ) : (
                                <p className="text-on-surface-variant text-xs font-medium break-words">—</p>
                              )}
                            </div>
                            <div className="text-left sm:text-right sm:shrink-0 min-w-0">
                              <p
                                className="text-sm sm:text-xl font-black text-primary italic leading-none py-0.5 px-1 truncate"
                                title={p.price != null ? `₵${Number(p.price).toLocaleString()}` : "Contact"}
                              >
                                {p.price != null ? `₵${Number(p.price).toLocaleString()}` : "Contact"}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className="bg-secondary/10 text-secondary border border-secondary/20 px-3 py-1 rounded-full text-[9px] font-black tracking-widest shadow-[0_0_15px_rgba(214,116,255,0.2)]">
                              {p.grade}
                            </span>
                            <span className="bg-surface-container-highest text-on-surface-variant px-3 py-1 rounded-full text-[9px] font-black tracking-widest">
                              {p.brand}
                            </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 mt-6">
                          <button
                            onClick={() => router.push(`/preorders/${p.id}`)}
                            className="py-4 rounded-full bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                            type="button"
                          >
                            <Eye className="h-4 w-4" />
                            View
                          </button>
                          <button
                            onClick={() => {
                              if (!hasContact) return;
                              window.open(contactLink, "_blank", "noopener,noreferrer");
                            }}
                            disabled={!hasContact}
                            className="py-4 rounded-full bg-primary text-on-primary-container font-black uppercase tracking-widest text-[10px] transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
                            type="button"
                          >
                            <MessageCircle className="h-4 w-4" />
                            Contact
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              : products.map((product) => (
                  <motion.div
                    key={product.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    whileHover={{ y: -12, scale: 1.02 }}
                    className="glass-card rounded-xl p-6 group transition-all duration-500 relative overflow-hidden premium-shadow flex flex-col h-full"
                  >
                    {isLoading && (
                      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm z-30 flex items-center justify-center">
                        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      </div>
                    )}
                    <div className="absolute top-6 right-6 z-20 bg-primary/20 text-primary border-primary/30 border px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest backdrop-blur-md shadow-lg">
                      Local Stock
                    </div>
                    <div className="aspect-square mb-6 rounded-lg overflow-hidden bg-surface-container-low flex items-center justify-center relative pt-4">
                      <img
                        className="object-contain w-[80%] h-[80%] group-hover:scale-110 transition-transform duration-700"
                        src={product.image || ""}
                        alt={product.name}
                      />
                    </div>
                    <div className="space-y-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-2 gap-2 sm:gap-4">
                          <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-bold text-on-surface group-hover:text-primary transition-colors break-words">{product.name}</h3>
                            <p className="text-on-surface-variant text-xs font-medium break-words">{product.specs}</p>
                          </div>
                          <div className="text-left sm:text-right sm:shrink-0 min-w-0">
                            <p className="text-sm sm:text-xl font-black text-primary italic leading-none py-0.5 px-1 truncate" title={`₵${product.price.toLocaleString()}`}>
                              ₵{product.price.toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className="bg-secondary/10 text-secondary border border-secondary/20 px-3 py-1 rounded-full text-[9px] font-black tracking-widest shadow-[0_0_15px_rgba(214,116,255,0.2)]">
                            {product.grade}
                          </span>
                          <span className="bg-surface-container-highest text-on-surface-variant px-3 py-1 rounded-full text-[9px] font-black tracking-widest">
                            {product.location || "—"}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3 mt-6">
                        <button
                          onClick={() => router.push(`/products/${product.id}`)}
                          className="py-4 rounded-full bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                          type="button"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </button>
                        <button
                          onClick={() => addToCart(product)}
                          className="py-4 rounded-full bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                          type="button"
                        >
                          <ShoppingCart className="h-4 w-4 text-primary" />
                          Cart
                        </button>
                        <button
                          onClick={() => startCheckout(product)}
                          disabled={checkoutState === "starting" || storefrontOrderMode !== StorefrontOrderMode.ONLINE}
                          className="py-4 rounded-full font-black uppercase tracking-widest text-[10px] transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60 bg-primary text-on-primary-container"
                          type="button"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          {checkoutState === "starting" ? "Starting..." : "Buy"}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
          </AnimatePresence>
          </div>
          {loadError && (
            <div className="mt-8 bg-error/10 border border-error/20 rounded-2xl p-6">
              <p className="text-sm font-bold text-error">{loadError}</p>
            </div>
          )}
          {checkoutState === "error" && checkoutError && (
            <div className="mt-8 bg-error/10 border border-error/20 rounded-2xl p-6">
              <p className="text-sm font-bold text-error">{checkoutError}</p>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isCartOpen && (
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
              <button onClick={() => setIsCartOpen(false)} className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors" type="button">
                <X className="h-6 w-6" />
              </button>
              <h2 className="text-2xl font-black text-white mb-2">Cart</h2>
              <p className="text-on-surface-variant text-sm mb-8">{cart.reduce((s, it) => s + it.quantity, 0)} item(s)</p>

              {cart.length === 0 ? (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                  <p className="text-on-surface-variant font-bold">Your cart is empty.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((it) => {
                    const p = products.find((x) => x.id === it.id) as any;
                    return (
                    <div key={it.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-white font-black truncate">{p?.name || it.id}</p>
                        <p className="text-xs text-on-surface-variant font-bold truncate">
                          {p?.specs || "—"} • Qty: {it.quantity}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => router.push(`/products/${it.id}`)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all" type="button" title="View">
                          <Eye className="h-5 w-5 text-white/80" />
                        </button>
                        <button onClick={() => removeFromCart(it.id)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all" type="button" title="Remove">
                          <Trash2 className="h-5 w-5 text-error" />
                        </button>
                      </div>
                    </div>
                  )})}
                </div>
              )}

              {storefrontOrderMode !== StorefrontOrderMode.ONLINE ? (
                <div className="mt-6 bg-primary/10 border border-primary/20 rounded-2xl p-4">
                  <p className="text-xs font-black uppercase tracking-widest text-primary">Ordering</p>
                  <p className="text-sm font-bold text-on-surface-variant mt-2">
                    {storefrontOrderMode === StorefrontOrderMode.CALL
                      ? callToOrderDetails
                        ? `Call to order: ${callToOrderDetails}`
                        : "Online ordering is disabled. Call to order."
                      : "Online ordering is currently disabled."}
                  </p>
                </div>
              ) : null}

              <div className="mt-8 flex gap-3">
                <button
                  onClick={() => setCart([])}
                  disabled={cart.length === 0}
                  className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all disabled:opacity-60"
                  type="button"
                >
                  Clear
                </button>
                <button
                  onClick={() => {
                    if (storefrontOrderMode !== StorefrontOrderMode.ONLINE) {
                      setCheckoutState("error");
                      if (storefrontOrderMode === StorefrontOrderMode.CALL) {
                        setCheckoutError(callToOrderDetails ? `Online ordering is disabled. Call to order: ${callToOrderDetails}` : "Online ordering is disabled. Call to order.");
                      } else {
                        setCheckoutError("Online ordering is currently disabled.");
                      }
                      return;
                    }
                    if (cart.length > 0) router.push("/checkout?cart=1");
                  }}
                  disabled={cart.length === 0 || storefrontOrderMode !== StorefrontOrderMode.ONLINE}
                  className="flex-1 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60"
                  type="button"
                >
                  Checkout
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTop && (
          <motion.button
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="fixed bottom-8 right-8 z-40 w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-[0_20px_50px_rgba(0,240,255,0.25)] hover:brightness-110 active:scale-95 transition-all"
            type="button"
            title="Back to top"
          >
            <ArrowUp className="h-6 w-6" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isFilterOpen ? (
          <>
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFilterOpen(false)}
              className="fixed inset-0 bg-black/40 z-40 lg:hidden"
              type="button"
            />
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="fixed left-0 right-0 bottom-0 z-50 lg:hidden bg-surface rounded-t-3xl border border-outline-variant/40 shadow-2xl p-6 max-h-[85vh] overflow-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <p className="text-sm font-black uppercase tracking-widest text-primary">Filters</p>
                <button
                  onClick={() => setIsFilterOpen(false)}
                  className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center"
                  type="button"
                >
                  <X className="h-5 w-5 text-on-surface-variant" />
                </button>
              </div>
              <FiltersPanel isInModal />
              <div className="pt-6">
                <button
                  onClick={() => setIsFilterOpen(false)}
                  className="w-full py-4 bg-primary text-on-primary font-black uppercase tracking-widest text-xs rounded-2xl hover:brightness-110 active:scale-95 transition-all"
                  type="button"
                >
                  Apply
                </button>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      <button
        onClick={() => setIsFilterOpen(true)}
        className="fixed bottom-8 left-8 z-40 w-14 h-14 rounded-full bg-secondary text-on-secondary flex items-center justify-center shadow-[0_20px_50px_rgba(214,116,255,0.25)] hover:brightness-110 active:scale-95 transition-all lg:hidden"
        type="button"
        title="Filters"
      >
        <SlidersHorizontal className="h-6 w-6" />
      </button>

      </main>

      {/* Footer */}
      <footer className="mt-24 pb-12 px-6 max-w-7xl mx-auto border-t border-white/5 pt-12 relative">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          <div className="space-y-4">
            <h6 className="font-bold text-on-surface">Experience</h6>
            <ul className="text-on-surface-variant text-sm space-y-2">
              <li><a className="hover:text-primary transition-colors" href="#">New Arrivals</a></li>
              <li><a className="hover:text-primary transition-colors" href="#">Pre-order Hub</a></li>
              <li><a className="hover:text-primary transition-colors" href="#">Certified Refurbished</a></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h6 className="font-bold text-on-surface">Support</h6>
            <ul className="text-on-surface-variant text-sm space-y-2">
              <li><a className="hover:text-primary transition-colors" href="#">Shipping Policy</a></li>
              <li><a className="hover:text-primary transition-colors" href="#">Warranty Check</a></li>
              <li><a className="hover:text-primary transition-colors" href="#">Contact Kumasi</a></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h6 className="font-bold text-on-surface">Company</h6>
            <ul className="text-on-surface-variant text-sm space-y-2">
              <li><a className="hover:text-primary transition-colors" href="#">Our Story</a></li>
              <li><a className="hover:text-primary transition-colors" href="#">Retail Locations</a></li>
              <li><a className="hover:text-primary transition-colors" href="#">Affiliates</a></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h6 className="font-bold text-on-surface">Social</h6>
            <div className="flex gap-4">
              {storefrontSocials.instagram ? (
                <a href={storefrontSocials.instagram} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full glass-card flex items-center justify-center hover:bg-primary/20 transition-all">
                  <Instagram className="h-4 w-4" />
                </a>
              ) : null}
              {storefrontSocials.x ? (
                <a href={storefrontSocials.x} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full glass-card flex items-center justify-center hover:bg-primary/20 transition-all">
                  <Twitter className="h-4 w-4" />
                </a>
              ) : null}
              {storefrontSocials.facebook ? (
                <a href={storefrontSocials.facebook} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full glass-card flex items-center justify-center hover:bg-primary/20 transition-all">
                  <Facebook className="h-4 w-4" />
                </a>
              ) : null}
              {storefrontSocials.whatsapp ? (
                <a href={storefrontSocials.whatsapp} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full glass-card flex items-center justify-center hover:bg-primary/20 transition-all">
                  <MessageCircle className="h-4 w-4" />
                </a>
              ) : null}
              {storefrontSocials.website ? (
                <a href={storefrontSocials.website} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full glass-card flex items-center justify-center hover:bg-primary/20 transition-all">
                  <Globe className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
        <p className="text-center text-on-surface-variant text-xs">{storefrontFooterText || `© 2024 ${systemName} Ghana.`}</p>
      </footer>
    </div>
  );
}
