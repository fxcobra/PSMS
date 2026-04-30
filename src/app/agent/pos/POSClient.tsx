"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { Search, Plus, Minus, Trash2, ShoppingCart, Banknote, CheckCircle2, Smartphone, RotateCcw, X, Users, Sun, Moon, LogOut, LayoutDashboard, UserPlus } from "lucide-react";
import { searchInventory } from "@/app/actions/search";
import { InventoryStatus } from "@prisma/client";
import { createPOSOrder, listRecentPOSOrders, lookupPOSOrder, processPOSReturn } from "@/app/actions/pos";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

export default function POSClient() {
  const { systemName, theme, setTheme } = useConfig();
  const router = useRouter();
  const { data: session } = useSession();
  
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedBrand, setSelectedBrand] = useState("All Brands");
  
  const [cart, setCart] = useState<Array<{ product: any; quantity: number }>>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [customerIslandOpen, setCustomerIslandOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerMatches, setCustomerMatches] = useState<any[]>([]);
  const [isCustomerLoading, setIsCustomerLoading] = useState(false);
  const [customerLoadError, setCustomerLoadError] = useState<string | null>(null);
  const [customerIndex, setCustomerIndex] = useState<any[]>([]);
  const customerIndexLoadedRef = useRef(false);
  const customerInputRef = useRef<HTMLInputElement | null>(null);
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "MOMO">("CASH");
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [returnQuery, setReturnQuery] = useState("");
  const [returnQty, setReturnQty] = useState(1);
  const [returnReason, setReturnReason] = useState("");
  const [returnStatus, setReturnStatus] = useState<string | null>(null);
  const [isReturning, setIsReturning] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [selectedReturnOrder, setSelectedReturnOrder] = useState<any | null>(null);
  const [returnProductId, setReturnProductId] = useState<string>("");

  useEffect(() => {
    const t = setTimeout(async () => {
      setIsSearching(true);
      const res = await searchInventory({ query, status: [InventoryStatus.GHANA_HUB], take: 60 });
      if (res.success) {
        const list = (res.data || []).filter((p: any) => Number(p.quantity || 0) > 0);
        setProducts(list);
      }
      setIsSearching(false);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!customerIslandOpen) return;
    if (customerIndexLoadedRef.current) return;
    customerIndexLoadedRef.current = true;
    (async () => {
      setCustomerLoadError(null);
      try {
        const res = await fetch(`/api/customers/recent?take=500`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!data?.success) {
          setCustomerLoadError(typeof data?.error === "string" ? data.error : "Failed to load customers");
          setCustomerIndex([]);
          return;
        }
        setCustomerIndex((data.data as any) || []);
      } catch {
        setCustomerLoadError("Failed to load customers");
        setCustomerIndex([]);
      }
    })();
  }, [customerIslandOpen]);

  useEffect(() => {
    if (!customerIslandOpen) return;
    const q = customerQuery.trim();
    if (!q) {
      setCustomerMatches([]);
      setIsCustomerLoading(false);
      return;
    }
    const t = setTimeout(async () => {
      setIsCustomerLoading(true);
      setCustomerLoadError(null);
      const local = customerIndex
        .filter((c: any) => {
          const hay = `${c?.name || ""} ${c?.phone || ""} ${c?.email || ""} ${c?.id || ""}`.toLowerCase();
          return hay.includes(q.toLowerCase());
        })
        .slice(0, 8);
      if (local.length) {
        setCustomerMatches(local);
        setIsCustomerLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/customers/search?q=${encodeURIComponent(q)}&take=8`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!data?.success) {
          setCustomerLoadError(typeof data?.error === "string" ? data.error : "Customer search failed");
          setCustomerMatches([]);
          setIsCustomerLoading(false);
          return;
        }
        setCustomerMatches((data.data as any) || []);
        setIsCustomerLoading(false);
      } catch {
        setCustomerLoadError("Customer search failed");
        setCustomerMatches([]);
        setIsCustomerLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [customerIslandOpen, customerQuery, customerIndex]);

  useEffect(() => {
    if (!customerIslandOpen) return;
    const t = setTimeout(() => customerInputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [customerIslandOpen]);

  useEffect(() => {
    if (!isReturnOpen) return;
    (async () => {
      const r = await listRecentPOSOrders({ take: 50 });
      if (r.success) setRecentOrders((r.data as any) || []);
    })();
  }, [isReturnOpen]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      const c = String(p?.category || "").trim();
      if (c) set.add(c);
    }
    return ["All Categories", ...Array.from(set).sort()];
  }, [products]);

  const brands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      const b = String(p?.brand || "").trim();
      if (b) set.add(b);
    }
    return ["All Brands", ...Array.from(set).sort()];
  }, [products]);

  const visibleProducts = useMemo(() => {
    return products
      .filter((p) => (selectedBrand === "All Brands" ? true : String(p?.brand || "") === selectedBrand))
      .filter((p) => (selectedCategory === "All Categories" ? true : String(p?.category || "") === selectedCategory));
  }, [products, selectedBrand, selectedCategory]);

  const addToCart = (p: any) => {
    if (p.quantity <= 0) return;
    setCart((prev) => {
      const ex = prev.find(it => it.product.id === p.id);
      if (ex) {
        if (ex.quantity >= p.quantity) return prev;
        return prev.map(it => it.product.id === p.id ? { ...it, quantity: it.quantity + 1 } : it);
      }
      return [...prev, { product: p, quantity: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart(prev => prev.map(it => {
      if (it.product.id === id) {
        const newQ = it.quantity + delta;
        if (newQ > 0 && newQ <= it.product.quantity) return { ...it, quantity: newQ };
      }
      return it;
    }));
  };

  const remove = (id: string) => setCart(prev => prev.filter(it => it.product.id !== id));

  const total = cart.reduce((sum, it) => sum + (it.product.price * it.quantity), 0);

  const saveNewCustomer = async () => {
    setIsAddingCustomer(true);
    setCustomerLoadError(null);
    try {
      const res = await fetch(`/api/customers/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCustomerName.trim(),
          phone: newCustomerPhone.trim() || undefined,
          email: newCustomerEmail.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!data?.success) {
        setCustomerLoadError(typeof data?.error === "string" ? data.error : "Failed to add customer");
        setIsAddingCustomer(false);
        return;
      }
      setSelectedCustomer(data.data);
      setCustomerIndex((prev) => [data.data, ...prev.filter((x: any) => x.id !== data.data.id)]);
      setCustomerMatches([]);
      setCustomerQuery("");
      setNewCustomerName("");
      setNewCustomerPhone("");
      setNewCustomerEmail("");
      setIsAddCustomerOpen(false);
      setCustomerIslandOpen(false);
      setIsAddingCustomer(false);
    } catch {
      setCustomerLoadError("Failed to add customer");
      setIsAddingCustomer(false);
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setIsProcessing(true);
    setError(null);
    const res = await createPOSOrder({
      items: cart.map(c => ({ productId: c.product.id, quantity: c.quantity })),
      customerId: selectedCustomer?.id || undefined,
      paymentMethod,
    });
    setIsProcessing(false);
    if (!res.success) {
      setError(res.error);
    } else {
      router.push(`/orders/receipt/${(res as any).data.id}/pos`);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <main className="pt-8 pb-12 px-6 max-w-[1800px] mx-auto">
        <div className="fixed top-6 left-0 right-0 z-40 flex justify-center px-6 pointer-events-none">
          <motion.div
            layout
            transition={{ type: "spring", stiffness: 260, damping: 25 }}
            className={`glass-card float-shadow px-4 py-3 border border-outline-variant/30 w-full max-w-[720px] pointer-events-auto ${
              customerIslandOpen ? "rounded-[10px]" : "rounded-full"
            }`}
          >
            <button
              onClick={() => setCustomerIslandOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-3"
              type="button"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-sm font-black text-on-surface truncate">{selectedCustomer ? selectedCustomer.name || "Customer" : "Walk-in Customer"}</p>
                  <p className="text-[11px] text-on-surface-variant font-bold truncate">{selectedCustomer ? selectedCustomer.phone || selectedCustomer.email || selectedCustomer.id : "Tap to select customer"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push("/dashboard");
                  }}
                  className="w-10 h-10 rounded-2xl bg-surface-container flex items-center justify-center"
                  type="button"
                  title="Back to Dashboard"
                >
                  <LayoutDashboard className="h-5 w-5 text-primary" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setTheme(theme === "dark" ? "light" : "dark");
                  }}
                  className="w-10 h-10 rounded-2xl bg-surface-container flex items-center justify-center"
                  type="button"
                  title={theme === "dark" ? "Switch to Light" : "Switch to Dark"}
                >
                  {theme === "dark" ? <Sun className="h-5 w-5 text-primary" /> : <Moon className="h-5 w-5 text-primary" />}
                </button>
                {session ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      signOut({ callbackUrl: "/storefront" });
                    }}
                    className="w-10 h-10 rounded-2xl bg-surface-container flex items-center justify-center"
                    type="button"
                    title="Logout"
                  >
                    <LogOut className="h-5 w-5 text-error" />
                  </button>
                ) : null}
                <div className="w-10 h-10 rounded-2xl bg-surface-container flex items-center justify-center">
                  {customerIslandOpen ? <X className="h-5 w-5 text-on-surface-variant" /> : <Search className="h-5 w-5 text-on-surface-variant" />}
                </div>
              </div>
            </button>

            {customerIslandOpen ? (
              <div className="mt-4 space-y-4">
                <div className="flex items-center gap-2 bg-surface-container rounded-2xl px-4 py-3 border border-outline-variant/30">
                  <Search className="h-4 w-4 text-on-surface-variant" />
                  <input
                    ref={customerInputRef}
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    className="bg-transparent outline-none text-sm font-bold text-on-surface w-full placeholder:text-on-surface-variant"
                    placeholder="Search customers by name, phone, email…"
                    type="text"
                  />
                </div>

                <div className="flex flex-col md:flex-row gap-3">
                  <button
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerQuery("");
                      setCustomerMatches([]);
                      setIsAddCustomerOpen(false);
                      setCustomerIslandOpen(false);
                    }}
                    className={`flex-1 p-4 rounded-2xl border text-left transition-all ${
                      !selectedCustomer ? "bg-primary/10 border-primary/25" : "bg-surface-container/60 border-outline-variant/30 hover:bg-surface-container-high/60"
                    }`}
                    type="button"
                  >
                    <p className={`text-sm font-black ${!selectedCustomer ? "text-primary" : "text-on-surface"}`}>Walk-in Customer</p>
                    <p className="text-[11px] text-on-surface-variant font-bold">Default POS customer</p>
                  </button>
                  <button
                    onClick={() => setIsAddCustomerOpen((v) => !v)}
                    className="flex-1 p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/60 hover:bg-surface-container-high/60 transition-all text-left"
                    type="button"
                  >
                    <p className="text-sm font-black text-on-surface flex items-center gap-2">
                      <UserPlus className="h-4 w-4 text-primary" />
                      Add Customer
                    </p>
                    <p className="text-[11px] text-on-surface-variant font-bold">Create or update customer</p>
                  </button>
                </div>

                {isAddCustomerOpen ? (
                  <div className="rounded-2xl border border-outline-variant/30 bg-surface-container/60 p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        value={newCustomerName}
                        onChange={(e) => setNewCustomerName(e.target.value)}
                        className="w-full bg-surface rounded-xl px-3 py-2 text-sm font-bold border border-outline-variant/30 outline-none"
                        placeholder="Full name"
                        type="text"
                      />
                      <input
                        value={newCustomerPhone}
                        onChange={(e) => setNewCustomerPhone(e.target.value)}
                        className="w-full bg-surface rounded-xl px-3 py-2 text-sm font-bold border border-outline-variant/30 outline-none"
                        placeholder="Phone"
                        type="text"
                      />
                      <input
                        value={newCustomerEmail}
                        onChange={(e) => setNewCustomerEmail(e.target.value)}
                        className="w-full bg-surface rounded-xl px-3 py-2 text-sm font-bold border border-outline-variant/30 outline-none"
                        placeholder="Email (optional)"
                        type="text"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={saveNewCustomer}
                        disabled={isAddingCustomer || newCustomerName.trim().length < 2}
                        className="px-5 py-3 rounded-xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                        type="button"
                      >
                        {isAddingCustomer ? "Saving…" : "Save Customer"}
                      </button>
                      <button
                        onClick={() => setIsAddCustomerOpen(false)}
                        className="px-5 py-3 rounded-xl bg-surface border border-outline-variant/30 text-on-surface font-black uppercase tracking-widest text-xs hover:bg-surface-container-high/60 transition-all"
                        type="button"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2">
                  {isCustomerLoading ? <p className="text-[10px] text-on-surface-variant font-bold px-2">Searching…</p> : null}
                  {customerLoadError ? <p className="text-[10px] text-error font-black px-2">{customerLoadError}</p> : null}
                  {customerMatches.length > 0 ? (
                    <div className="rounded-2xl overflow-hidden border border-outline-variant/30 bg-surface-container/60">
                      {customerMatches.map((c: any) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerQuery("");
                            setCustomerMatches([]);
                            setCustomerIslandOpen(false);
                          }}
                          className="w-full px-4 py-3 flex items-center justify-between hover:bg-surface-container-high/50 transition-all text-left"
                          type="button"
                        >
                          <div className="min-w-0">
                            <p className="text-on-surface font-black text-sm truncate">{c.name || "Customer"}</p>
                            <p className="text-xs text-on-surface-variant font-bold truncate">{c.phone || c.email || c.id}</p>
                          </div>
                          <Users className="h-4 w-4 text-on-surface-variant" />
                        </button>
                      ))}
                    </div>
                  ) : customerQuery.trim() && !isCustomerLoading ? (
                    <p className="text-[10px] text-on-surface-variant font-bold px-2">No matches.</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </motion.div>
        </div>

        <div className="h-24" />

        <div className="w-full flex flex-col lg:flex-row gap-8">
          
          {/* Left: Products & Search */}
          <div className="flex-1 space-y-6">
            <div>
              <motion.h2 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-3xl font-extrabold tracking-tight text-on-surface"
              >
                POS
              </motion.h2>
              <p className="text-on-surface-variant mt-2"></p>
            </div>

            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-on-surface-variant" />
              <input
                type="text"
                placeholder="Search products by name, IMEI..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="w-full bg-surface-container-high text-on-surface rounded-xl pl-12 pr-4 py-4 border border-outline-variant/30 focus:border-primary focus:outline-none transition-colors text-lg"
              />
            </div>

            <div className="flex gap-2 flex-wrap">
              {brands.map((b) => (
                <button
                  key={b}
                  onClick={() => setSelectedBrand(b)}
                  className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${
                    selectedBrand === b
                      ? "bg-secondary/15 text-secondary border-secondary/25"
                      : "bg-surface-container/60 text-on-surface-variant border-outline-variant/30 hover:bg-surface-container-high/60 hover:text-on-surface"
                  }`}
                  type="button"
                >
                  {b}
                </button>
              ))}
            </div>

            <div className="flex gap-2 flex-wrap">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCategory(c)}
                  className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${
                    selectedCategory === c
                      ? "bg-primary/20 text-primary border-primary/30"
                      : "bg-surface-container/60 text-on-surface-variant border-outline-variant/30 hover:bg-surface-container-high/60 hover:text-on-surface"
                  }`}
                  type="button"
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {visibleProducts.map((p: any) => (
                <div key={p.id} className="glass-card p-3 md:p-4 rounded-xl flex flex-col justify-between border-l-2 border-primary/50 hover:border-primary transition-all">
                  <div>
                    <h3 className="text-on-surface font-bold truncate text-sm md:text-base">{p.name}</h3>
                    <p className="text-[10px] md:text-xs text-on-surface-variant truncate">{p.storage} • {p.ram}</p>
                    <p className="text-[10px] md:text-xs text-on-surface-variant font-bold uppercase tracking-widest mt-1 truncate">
                      Condition: <span className="text-on-surface">{String(p.grade || "—")}</span>
                    </p>
                    <p className="text-[10px] text-primary mt-1 font-mono">{p.identifier || "No IMEI"}</p>
                    <p className="text-[10px] text-on-surface-variant mt-2 font-bold uppercase tracking-widest">Available: {Number(p.quantity || 0)}</p>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-on-surface font-black text-sm md:text-base">GH₵ {p.price.toLocaleString()}</p>
                    <button 
                      onClick={() => addToCart(p)}
                      disabled={p.quantity <= 0}
                      className="bg-primary/10 text-primary hover:bg-primary hover:text-on-primary transition-colors p-2 rounded-lg disabled:opacity-50"
                      type="button"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ))}
              {visibleProducts.length === 0 && query && !isSearching && (
                <p className="text-on-surface-variant col-span-full py-8 text-center">No available products found.</p>
              )}
            </div>
          </div>

          {/* Right: Cart & Checkout */}
          <div className="hidden lg:block w-full lg:w-[400px] xl:w-[450px] flex-shrink-0">
            <div className="bg-surface-container rounded-2xl p-6 border border-white/5 sticky top-24 shadow-2xl flex flex-col max-h-[calc(100vh-120px)]">
              <div className="flex items-center justify-between gap-3 mb-6">
                <h2 className="text-xl font-bold text-on-surface flex items-center gap-2">
                  <ShoppingCart className="h-6 w-6 text-primary" />
                  Current Order
                </h2>
                <button
                  onClick={() => {
                    setReturnStatus(null);
                    setReturnError(null);
                    setIsReturnOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-surface-container-high/50 border border-outline-variant/30 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:bg-surface-container-high transition-all flex items-center gap-2"
                  type="button"
                >
                  <RotateCcw className="h-4 w-4 text-secondary" />
                  Return
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 space-y-4 scrollbar-thin">
                {cart.map(c => (
                  <div key={c.product.id} className="bg-surface-container-high rounded-xl p-3 flex gap-3 border border-white/5">
                    <div className="flex-1">
                      <p className="text-on-surface text-sm font-bold truncate">{c.product.name}</p>
                      <p className="text-xs text-primary font-bold">GH₵ {c.product.price.toLocaleString()}</p>
                      <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-widest mt-1 truncate">
                        Condition: <span className="text-on-surface">{String(c.product.grade || "—")}</span>
                      </p>
                      <p className="text-[10px] text-on-surface-variant font-mono truncate">{c.product.identifier || "No IMEI"}</p>
                      <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-widest mt-1">Qty: {c.quantity}</p>
                    </div>
                    <div className="flex items-center gap-2 bg-surface rounded-lg px-2 border border-outline-variant/30">
                      <button onClick={() => updateQty(c.product.id, -1)} className="text-on-surface-variant hover:text-on-surface p-1" type="button"><Minus className="h-3 w-3" /></button>
                      <span className="text-on-surface text-xs font-bold w-4 text-center">{c.quantity}</span>
                      <button onClick={() => updateQty(c.product.id, 1)} className="text-on-surface-variant hover:text-on-surface p-1" type="button"><Plus className="h-3 w-3" /></button>
                    </div>
                    <button onClick={() => remove(c.product.id)} className="text-error/70 hover:text-error p-2 rounded-lg transition-colors" type="button">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {cart.length === 0 && (
                  <div className="text-center py-10 opacity-50">
                    <ShoppingCart className="h-12 w-12 mx-auto text-on-surface-variant mb-2" />
                    <p className="text-on-surface-variant text-sm">Cart is empty</p>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-6 border-t border-white/10 space-y-4">
                <div>
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-2 block">Payment Method</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setPaymentMethod("CASH")} className={`py-2 rounded-lg flex items-center justify-center gap-2 text-sm font-bold transition-all ${paymentMethod === "CASH" ? "bg-primary text-on-primary" : "bg-surface text-on-surface hover:bg-surface-container-high/50"}`} type="button">
                      <Banknote className="h-4 w-4" /> Cash
                    </button>
                    <button onClick={() => setPaymentMethod("MOMO")} className={`py-2 rounded-lg flex items-center justify-center gap-2 text-sm font-bold transition-all ${paymentMethod === "MOMO" ? "bg-primary text-on-primary" : "bg-surface text-on-surface hover:bg-surface-container-high/50"}`} type="button">
                      <Smartphone className="h-4 w-4" /> MOMO
                    </button>
                  </div>
                </div>

                <div className="flex justify-between items-center py-2">
                  <span className="text-on-surface-variant font-medium">Total Amount</span>
                  <span className="text-2xl font-black text-on-surface">GH₵ {total.toLocaleString()}</span>
                </div>

                {error && <p className="text-error text-xs font-bold text-center bg-error/10 py-2 rounded">{error}</p>}
                {returnStatus && <p className="text-secondary text-xs font-bold text-center bg-secondary/10 py-2 rounded">{returnStatus}</p>}

                <button
                  onClick={handleCheckout}
                  disabled={cart.length === 0 || isProcessing}
                  className="w-full py-4 bg-primary text-on-primary font-black uppercase tracking-widest text-sm rounded-xl shadow-[0_0_20px_rgb(var(--color-primary)/0.20)] hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 disabled:hover:brightness-100 flex justify-center items-center gap-2"
                  type="button"
                >
                  {isProcessing ? "Processing..." : "Complete Order"}
                  {!isProcessing && <CheckCircle2 className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>

        </div>

        <button
          onClick={() => setIsMobileCartOpen(true)}
          className="fixed bottom-8 right-8 z-50 lg:hidden w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-[0_20px_50px_rgb(var(--color-primary)/0.25)] hover:brightness-110 active:scale-95 transition-all"
          type="button"
          title="Cart"
        >
          <ShoppingCart className="h-6 w-6" />
          {cart.length ? (
            <span className="absolute -top-1 -right-1 min-w-6 h-6 px-2 rounded-full bg-secondary text-on-secondary text-[10px] font-black flex items-center justify-center border border-secondary/30">
              {cart.length}
            </span>
          ) : null}
        </button>

        {isMobileCartOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button onClick={() => setIsMobileCartOpen(false)} className="absolute inset-0 bg-black/40" type="button" />
            <div className="absolute left-0 right-0 bottom-0 bg-surface rounded-t-3xl border border-outline-variant/40 p-6 max-h-[85vh] overflow-auto">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-black uppercase tracking-widest text-primary">Cart</p>
                <button onClick={() => setIsMobileCartOpen(false)} className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center" type="button">
                  <X className="h-5 w-5 text-on-surface-variant" />
                </button>
              </div>
              <div className="space-y-4">
                {cart.length === 0 ? (
                  <p className="text-on-surface-variant font-bold">Cart is empty</p>
                ) : (
                  cart.map((c) => (
                    <div key={c.product.id} className="bg-surface-container-high rounded-xl p-3 flex gap-3 border border-outline-variant/20">
                      <div className="flex-1 min-w-0">
                        <p className="text-on-surface text-sm font-black truncate">{c.product.name}</p>
                        <p className="text-xs text-primary font-bold">GH₵ {c.product.price.toLocaleString()}</p>
                        <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-widest mt-1 truncate">
                          Condition: <span className="text-on-surface">{String(c.product.grade || "—")}</span>
                        </p>
                        <p className="text-[10px] text-on-surface-variant font-mono truncate">{c.product.identifier || "No IMEI"}</p>
                      </div>
                      <div className="flex items-center gap-2 bg-surface rounded-lg px-2 border border-outline-variant/30">
                        <button onClick={() => updateQty(c.product.id, -1)} className="text-on-surface-variant hover:text-on-surface p-1" type="button"><Minus className="h-3 w-3" /></button>
                        <span className="text-on-surface text-xs font-black w-4 text-center">{c.quantity}</span>
                        <button onClick={() => updateQty(c.product.id, 1)} className="text-on-surface-variant hover:text-on-surface p-1" type="button"><Plus className="h-3 w-3" /></button>
                      </div>
                      <button onClick={() => remove(c.product.id)} className="text-error/80 hover:text-error p-2 rounded-lg transition-colors" type="button">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}

                <div className="flex justify-between items-center py-2">
                  <span className="text-on-surface-variant font-bold">Total</span>
                  <span className="text-2xl font-black text-on-surface">GH₵ {total.toLocaleString()}</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-2 block">Payment Method</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setPaymentMethod("CASH")} className={`py-3 rounded-xl flex items-center justify-center gap-2 text-sm font-black transition-all ${paymentMethod === "CASH" ? "bg-primary text-on-primary" : "bg-surface-container-high/60 text-on-surface hover:bg-surface-container-high"}`} type="button">
                      <Banknote className="h-4 w-4" /> Cash
                    </button>
                    <button onClick={() => setPaymentMethod("MOMO")} className={`py-3 rounded-xl flex items-center justify-center gap-2 text-sm font-black transition-all ${paymentMethod === "MOMO" ? "bg-primary text-on-primary" : "bg-surface-container-high/60 text-on-surface hover:bg-surface-container-high"}`} type="button">
                      <Smartphone className="h-4 w-4" /> MOMO
                    </button>
                  </div>
                </div>

                {error && <p className="text-error text-xs font-black text-center bg-error/10 py-2 rounded">{error}</p>}
                <button
                  onClick={handleCheckout}
                  disabled={cart.length === 0 || isProcessing}
                  className="w-full py-4 bg-primary text-on-primary font-black uppercase tracking-widest text-sm rounded-2xl hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
                  type="button"
                >
                  {isProcessing ? "Processing..." : "Complete Order"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {isReturnOpen ? (
        <div className="fixed inset-0 z-50">
          <button
            onClick={() => setIsReturnOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-lg"
            type="button"
          />
          <div className="relative w-full max-w-lg mx-auto bg-surface-container rounded-2xl p-6 border border-white/10 mt-10 mb-10 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-black text-white">Process Return</h3>
              <button onClick={() => setIsReturnOpen(false)} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all" type="button">
                <X className="h-5 w-5 text-white" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-black uppercase tracking-widest text-on-surface-variant">Recent Orders</p>
                <button
                  onClick={async () => {
                    const r = await listRecentPOSOrders({ take: 50 });
                    if (r.success) setRecentOrders((r.data as any) || []);
                  }}
                  className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10 transition-all"
                  type="button"
                >
                  Refresh
                </button>
              </div>
              {recentOrders.length > 0 ? (
                <div className="max-h-[180px] overflow-y-auto rounded-xl border border-white/10">
                  {recentOrders.map((o: any) => (
                    <button
                      key={o.id}
                      onClick={() => {
                        setSelectedReturnOrder(o);
                        setReturnQuery(o.id);
                        const meta = (o.events || []).find((x: any) => x.key === "pos_meta");
                        try {
                          const j = meta?.desc ? JSON.parse(meta.desc) : null;
                          const pm = String(j?.paymentMethod || "").trim();
                          if (pm === "CASH" || pm === "MOMO") setPaymentMethod(pm);
                        } catch {
                        }
                        const first = (o.items || [])[0];
                        setReturnProductId(first?.productId || "");
                        setReturnQty(1);
                      }}
                      className="w-full px-4 py-3 border-b border-white/5 hover:bg-white/5 transition-all text-left"
                      type="button"
                    >
                      <p className="text-white font-black text-sm">#{String(o.id).slice(0, 8).toUpperCase()}</p>
                      <p className="text-xs text-on-surface-variant font-mono">{o.customer?.name || "Walk-in"} • {o.customer?.phone || "—"}</p>
                    </button>
                  ))}
                </div>
              ) : null}

              <input
                value={returnQuery}
                onChange={(e) => setReturnQuery(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Order ID / POS Ref / IMEI"
                type="text"
              />
              {returnError ? (
                <p className="text-error text-xs font-bold text-center bg-error/10 py-2 rounded">{returnError}</p>
              ) : null}
              {returnStatus ? (
                <p className="text-secondary text-xs font-bold text-center bg-secondary/10 py-2 rounded">{returnStatus}</p>
              ) : null}
              <button
                onClick={async () => {
                  setReturnError(null);
                  const r = await lookupPOSOrder({ q: returnQuery });
                  if (!r.success) {
                    setSelectedReturnOrder(null);
                    setReturnError(typeof r.error === "string" ? r.error : "Order not found");
                    return;
                  }
                  const o = r.data as any;
                  setSelectedReturnOrder(o);
                  const meta = (o.events || []).find((x: any) => x.key === "pos_meta");
                  try {
                    const j = meta?.desc ? JSON.parse(meta.desc) : null;
                    const pm = String(j?.paymentMethod || "").trim();
                    if (pm === "CASH" || pm === "MOMO") setPaymentMethod(pm);
                  } catch {
                  }
                  const first = (o.items || [])[0];
                  setReturnProductId(first?.productId || "");
                  setReturnQty(1);
                }}
                disabled={!returnQuery.trim()}
                className="w-full py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all"
                type="button"
              >
                Load Order
              </button>

              {(() => {
                const o = selectedReturnOrder;
                if (!o) return null;
                const pid = String(returnProductId || "");
                const item = (o.items || []).find((x: any) => String(x.productId) === pid) || null;
                const purchased = Number(item?.quantity || 0) || 0;
                const returned = (o.events || [])
                  .filter((e: any) => String(e?.key || "").startsWith("pos_return:"))
                  .reduce((sum: number, e: any) => {
                    try {
                      const j = e?.desc ? JSON.parse(e.desc) : null;
                      if (!j || typeof j !== "object") return sum;
                      if (j.productId && String(j.productId) !== pid) return sum;
                      const q = Number(j.qty || 0);
                      return sum + (Number.isFinite(q) && q > 0 ? q : 0);
                    } catch {
                      return sum;
                    }
                  }, 0);
                const remaining = Math.max(0, purchased - returned);
                if (!purchased) return null;
                return (
                  <div className="bg-surface-container-high/60 border border-outline-variant/30 rounded-xl p-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Limits</p>
                    <p className="text-xs text-white/80 font-bold mt-1">
                      Purchased: {purchased} • Returned: {returned} • Remaining: {remaining}
                    </p>
                  </div>
                );
              })()}

              {selectedReturnOrder ? (
                <div className="bg-surface-container-high/60 border border-outline-variant/30 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Loaded Order</p>
                      <p className="text-on-surface font-black truncate">#{String(selectedReturnOrder.id).slice(0, 10).toUpperCase()}</p>
                      <p className="text-xs text-on-surface-variant truncate">
                        {selectedReturnOrder.customer?.name || "Walk-in"} • {selectedReturnOrder.customer?.phone || "—"}
                      </p>
                    </div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-primary">
                      Items: {Number((selectedReturnOrder.items || []).length || 0)}
                    </p>
                  </div>
                </div>
              ) : null}

              {selectedReturnOrder && (selectedReturnOrder.items || []).length > 1 ? (
                <select
                  value={returnProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setReturnProductId(pid);
                    const it = (selectedReturnOrder.items || []).find((x: any) => x.productId === pid);
                    setReturnQty(1);
                  }}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {(selectedReturnOrder.items || []).map((it: any) => (
                    <option key={it.productId} value={it.productId} className="bg-surface">
                      {it.product?.name || it.productId} (Qty {it.quantity})
                    </option>
                  ))}
                </select>
              ) : null}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  value={String(returnQty)}
                  onChange={(e) => setReturnQty(Math.max(1, Number(e.target.value || 1)))}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Quantity"
                  type="number"
                  min={1}
                />
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as "CASH" | "MOMO")}
                  className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="CASH">CASH</option>
                  <option value="MOMO">MOMO</option>
                </select>
              </div>
              <textarea
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full bg-surface-container-high border border-white/10 rounded-xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30 min-h-[110px]"
                placeholder="Reason (required)"
              />

              <button
                onClick={async () => {
                  setIsReturning(true);
                  setReturnError(null);
                  setReturnStatus(null);
                  const res = await processPOSReturn({
                    query: returnQuery,
                    orderId: selectedReturnOrder?.id || undefined,
                    productId: returnProductId || undefined,
                    quantity: returnQty,
                    paymentMethod,
                    reason: returnReason,
                  });
                  setIsReturning(false);
                  if (!res.success) {
                    setReturnError(typeof res.error === "string" ? res.error : "Return failed");
                    return;
                  }
                  setReturnStatus("Return processed and moved to RMA");
                  setIsReturnOpen(false);
                }}
                disabled={isReturning || !returnQuery.trim() || returnReason.trim().length < 2}
                className="w-full py-4 rounded-2xl bg-secondary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60"
                type="button"
              >
                {isReturning ? "Saving…" : "Confirm Return"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
