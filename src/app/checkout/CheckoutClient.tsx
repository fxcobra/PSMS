"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  Lock, 
  Shield, 
  Truck, 
  Store, 
  Zap, 
  CheckCircle2, 
  Smartphone,
  Plus,
  Minus,
  Trash2
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { getProductById, getProductsByIds } from "@/app/actions/products";
import { listDeliveryOptions } from "@/app/actions/delivery";
import { createOrder } from "@/app/actions/order";
import { getProfileContact, updateProfileContact } from "@/app/actions/profile";
import { DeliveryType } from "@prisma/client";

export default function CheckoutClient() {
  const { systemName, storefrontFooterText } = useConfig();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();

  const productId = searchParams.get("productId") || "";
  const cartMode = searchParams.get("cart") === "1";

  const [items, setItems] = useState<Array<{ product: any; quantity: number }>>([]);
  const [deliveryOptions, setDeliveryOptions] = useState<any[]>([]);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string>("");
  const [profilePhone, setProfilePhone] = useState<string | null>(null);
  const [deliveryAddress1, setDeliveryAddress1] = useState("");
  const [deliveryAddress2, setDeliveryAddress2] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryRegion, setDeliveryRegion] = useState("");
  const [deliveryLandmark, setDeliveryLandmark] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [saveDeliveryToProfile, setSaveDeliveryToProfile] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [lastReference, setLastReference] = useState<string | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    const from = cartMode ? `/checkout?cart=1` : `/checkout?productId=${encodeURIComponent(productId)}`;
    if (!session?.user?.id) {
      router.push(`/auth/login?from=${encodeURIComponent(from)}`);
      return;
    }
    if (!cartMode && !productId) return;

    let mounted = true;
    (async () => {
      const loadProducts = async () => {
        if (cartMode) {
          let ids: string[] = [];
          let qtyMap = new Map<string, number>();
          try {
            const raw = localStorage.getItem("cart");
            const parsed = raw ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) {
              for (const entry of parsed) {
                const id = entry?.id;
                if (!id) continue;
                const q = Number(entry?.quantity || entry?.qty || 1);
                qtyMap.set(id, (qtyMap.get(id) || 0) + (Number.isFinite(q) && q > 0 ? q : 1));
              }
            }
          } catch {
          }
          ids = Array.from(qtyMap.keys());
          if (ids.length === 0) return { success: true, data: [] as any[], qtyMap };
          const res = await getProductsByIds(ids);
          return { success: res.success, data: res.success ? (res.data as any[]) : [], qtyMap, error: (res as any).error };
        }
        const p = await getProductById(productId);
        return { success: p.success, data: p.success ? [p.data] : [], qtyMap: new Map([[productId, 1]]), error: (p as any).error };
      };

      const [p, d, c] = await Promise.all([loadProducts(), listDeliveryOptions(), getProfileContact()]);
      if (!mounted) return;

      if (!p.success) {
        setItems([]);
        setErrorText(typeof (p as any).error === "string" ? (p as any).error : "Failed to load products");
      } else {
        const list = (p.data as any[]) || [];
        const mapped = list.map((prod) => ({
          product: prod,
          quantity: p.qtyMap?.get(prod.id) || 1,
        }));
        setItems(mapped);
      }
      const opts = d.success ? ((d.data as any) || []) : [];
      setDeliveryOptions(opts);
      setSelectedDeliveryId((prev) => prev || (opts[0]?.id ?? ""));

      const contact = c.success ? (c.data as any) : null;
      setProfilePhone(contact?.phone ?? null);
      setDeliveryAddress1(contact?.deliveryAddress1 || "");
      setDeliveryAddress2(contact?.deliveryAddress2 || "");
      setDeliveryCity(contact?.deliveryCity || "");
      setDeliveryRegion(contact?.deliveryRegion || "");
      setDeliveryLandmark(contact?.deliveryLandmark || "");
      setDeliveryInstructions(contact?.deliveryInstructions || "");

    })();

    return () => {
      mounted = false;
    };
  }, [productId, cartMode, router, session?.user?.id, sessionStatus]);

  const selectedDelivery = deliveryOptions.find((o) => o.id === selectedDeliveryId) || null;
  const isDeliverySelected = selectedDelivery?.type === DeliveryType.DELIVERY;
  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
  const unitDeliveryFee = selectedDelivery ? Number(selectedDelivery.fee || 0) : 0;
  const deliveryFee =
    selectedDelivery?.feeMode === "PER_DEVICE" ? unitDeliveryFee * totalQty : unitDeliveryFee;
  const baseTotal = items.reduce((sum, it) => sum + Number(it.product?.price || 0) * Number(it.quantity || 0), 0);
  const total = baseTotal + deliveryFee;

  const openPaystackCheckout = async (_reference: string, checkoutUrl: string) => {
    window.location.href = checkoutUrl;
  };

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />
      
      <main className="pt-32 pb-20 px-6 max-w-[1800px] mx-auto min-h-screen relative overflow-hidden">
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.1)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.1)_0px,_transparent_50%)] opacity-50" />
        </div>

        <div className="relative z-10">
          <div className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <motion.span 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-primary/10 text-primary px-4 py-1.5 rounded-full text-[0.65rem] font-bold tracking-widest uppercase mb-4 inline-block border border-primary/20"
              >
                Secure Checkout
              </motion.span>
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-5xl font-bold tracking-tight text-white mb-2"
              >
                Finalize Your Order
              </motion.h1>
              <motion.p 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-on-surface-variant max-w-md text-lg"
              >
                You&apos;re moments away from atmospheric excellence. Review and confirm.
              </motion.p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 space-y-8">
              <section>
                <div className="flex items-center gap-3 mb-6">
                  <span className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">1</span>
                  <h2 className="text-xl font-semibold text-white">Delivery Options</h2>
                </div>
                <div className="space-y-4">
                  {deliveryOptions.length === 0 ? (
                    <div className="glass-card p-6 rounded-xl border border-white/10">
                      <p className="text-on-surface-variant font-bold">No delivery options configured yet.</p>
                      <p className="text-on-surface-variant text-sm mt-2">Go to Logistics → Delivery Prices to add options.</p>
                    </div>
                  ) : (
                    deliveryOptions.map((opt) => {
                      const isSelected = opt.id === selectedDeliveryId;
                      const Icon = opt.type === DeliveryType.PICKUP ? Store : opt.fee > 0 ? Truck : Zap;
                      return (
                        <label key={opt.id} className="relative group cursor-pointer block">
                          <input
                            checked={isSelected}
                            onChange={() => setSelectedDeliveryId(opt.id)}
                            className="peer sr-only"
                            name="delivery"
                            type="radio"
                          />
                          <div className="glass-card p-6 rounded-xl border border-transparent peer-checked:border-primary/40 transition-all duration-300 group-hover:bg-surface-container-high inner-glow">
                            <div className="flex items-center justify-between gap-6">
                              <div className="flex items-center gap-4 min-w-0">
                                <div className={`w-12 h-12 rounded-xl ${isSelected ? "bg-primary/10" : "bg-white/5"} flex items-center justify-center`}>
                                  <Icon className={`h-6 w-6 ${isSelected ? "text-primary" : "text-on-surface-variant"}`} />
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-white truncate">{opt.name}</p>
                                  <p className="text-sm text-on-surface-variant truncate">{opt.timeframe || (opt.type === DeliveryType.PICKUP ? "Pickup at store" : "Delivery")}</p>
                                </div>
                              </div>
                              <p className={`font-black ${isSelected ? "text-primary" : "text-white"}`}>₵ {Number(opt.fee || 0).toLocaleString()}</p>
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="mt-6 space-y-4">
                  <div>
                    <label className="text-[0.65rem] uppercase font-bold tracking-widest text-on-surface-variant ml-1">Delivery Information</label>
                    <p className="text-xs text-on-surface-variant mt-2">No ZIP/postal code required.</p>
                    {!isDeliverySelected ? (
                      <p className="text-xs text-on-surface-variant mt-2">Select a delivery option above to enable delivery details.</p>
                    ) : null}
                  </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        value={deliveryAddress1}
                        onChange={(e) => setDeliveryAddress1(e.target.value)}
                        disabled={!isDeliverySelected}
                        className="w-full bg-surface-container-low border border-white/5 rounded-xl py-4 px-6 focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-zinc-600 outline-none text-white"
                        placeholder="Address line 1 (required)"
                        type="text"
                      />
                      <input
                        value={deliveryAddress2}
                        onChange={(e) => setDeliveryAddress2(e.target.value)}
                        disabled={!isDeliverySelected}
                        className="w-full bg-surface-container-low border border-white/5 rounded-xl py-4 px-6 focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-zinc-600 outline-none text-white"
                        placeholder="Address line 2 (optional)"
                        type="text"
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        value={deliveryCity}
                        onChange={(e) => setDeliveryCity(e.target.value)}
                        disabled={!isDeliverySelected}
                        className="w-full bg-surface-container-low border border-white/5 rounded-xl py-4 px-6 focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-zinc-600 outline-none text-white"
                        placeholder="City (required)"
                        type="text"
                      />
                      <input
                        value={deliveryRegion}
                        onChange={(e) => setDeliveryRegion(e.target.value)}
                        disabled={!isDeliverySelected}
                        className="w-full bg-surface-container-low border border-white/5 rounded-xl py-4 px-6 focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-zinc-600 outline-none text-white"
                        placeholder="Region (required)"
                        type="text"
                      />
                    </div>
                    <input
                      value={deliveryLandmark}
                      onChange={(e) => setDeliveryLandmark(e.target.value)}
                      disabled={!isDeliverySelected}
                      className="w-full bg-surface-container-low border border-white/5 rounded-xl py-4 px-6 focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-zinc-600 outline-none text-white"
                      placeholder="Nearest landmark (optional)"
                      type="text"
                    />
                    <textarea
                      value={deliveryInstructions}
                      onChange={(e) => setDeliveryInstructions(e.target.value)}
                      disabled={!isDeliverySelected}
                      className="w-full bg-surface-container-low border border-white/5 rounded-xl py-4 px-6 focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-zinc-600 outline-none text-white min-h-[120px]"
                      placeholder="Delivery instructions (optional)"
                    />
                    <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-5 py-4">
                      <input
                        checked={saveDeliveryToProfile}
                        onChange={(e) => setSaveDeliveryToProfile(e.target.checked)}
                        disabled={!isDeliverySelected}
                        type="checkbox"
                      />
                      <span className="text-sm font-bold text-white">Save delivery info to my profile</span>
                    </label>
                </div>
              </section>
            </div>

            <div className="lg:col-span-5">
              <div className="sticky top-28 space-y-6">
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="glass-card p-8 rounded-xl inner-glow border border-primary/10 overflow-hidden relative shadow-2xl"
                >
                  <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-[80px] rounded-full" />
                  <h2 className="text-xl font-bold mb-8 text-white">Order Summary</h2>
                  
                  <div className="space-y-3 mb-8">
                    {items.length === 0 ? (
                      <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                        <p className="text-on-surface-variant font-bold">No items selected.</p>
                      </div>
                    ) : (
                      items.map((it) => {
                        const p = it.product;
                        const max = Math.max(1, Number(p?.quantity || 1));
                        return (
                          <div key={p.id} className="flex items-start gap-5 p-4 bg-white/5 rounded-xl border border-white/5">
                            <div className="w-20 h-20 rounded-lg bg-zinc-800 overflow-hidden flex-shrink-0 border border-white/5">
                              {p?.image ? (
                                <img alt="Product" className="w-full h-full object-cover" src={p.image} />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                                  <Smartphone className="h-9 w-9" />
                                </div>
                              )}
                            </div>
                            <div className="flex-grow min-w-0">
                              <h3 className="font-bold text-white truncate">{p?.name || "—"}</h3>
                              <p className="text-xs text-on-surface-variant truncate">{p?.specs || "—"}</p>
                              <div className="mt-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => {
                                      setItems((prev) =>
                                        prev.map((x) =>
                                          x.product.id === p.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x
                                        )
                                      );
                                    }}
                                    className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all"
                                    type="button"
                                  >
                                    <Minus className="h-4 w-4 text-white" />
                                  </button>
                                  <span className="min-w-10 text-center text-sm font-black text-white">{it.quantity}</span>
                                  <button
                                    onClick={() => {
                                      setItems((prev) =>
                                        prev.map((x) =>
                                          x.product.id === p.id ? { ...x, quantity: Math.min(max, x.quantity + 1) } : x
                                        )
                                      );
                                    }}
                                    disabled={it.quantity >= max}
                                    className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all disabled:opacity-60"
                                    type="button"
                                  >
                                    <Plus className="h-4 w-4 text-primary" />
                                  </button>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-primary font-black">₵ {(Number(p?.price || 0) * it.quantity).toLocaleString()}</span>
                                  {cartMode ? (
                                    <button
                                      onClick={() => setItems((prev) => prev.filter((x) => x.product.id !== p.id))}
                                      className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all"
                                      type="button"
                                      title="Remove"
                                    >
                                      <Trash2 className="h-4 w-4 text-error" />
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                              <p className="mt-2 text-[10px] text-on-surface-variant font-bold uppercase tracking-widest">
                                Available: {Number(p?.quantity ?? 0)}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-4 border-t border-white/5 pt-8 mb-8">
                    <div className="flex justify-between text-sm">
                      <span className="text-on-surface-variant">Subtotal</span>
                      <span className="text-white font-medium">₵ {baseTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-on-surface-variant">
                        {selectedDelivery
                          ? `${selectedDelivery.name}${selectedDelivery.feeMode === "PER_DEVICE" ? ` (${totalQty} device${totalQty === 1 ? "" : "s"})` : ""}`
                          : "Delivery"}
                      </span>
                      <span className="text-white font-medium">₵ {deliveryFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-white/10">
                      <span className="text-lg font-bold text-white">Total</span>
                      <div className="text-right">
                        <p className="text-3xl font-black text-primary tracking-tighter">₵ {total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        <p className="text-[0.65rem] text-on-surface-variant uppercase font-bold tracking-widest">Payable amount</p>
                      </div>
                    </div>
                  </div>

                  {errorText ? (
                    <div className="mb-6 p-4 rounded-xl bg-error/10 border border-error/20">
                      <p className="text-sm text-error font-semibold">{errorText}</p>
                    </div>
                  ) : null}

                  {!profilePhone ? (
                    <div className="mb-6 p-4 rounded-xl bg-secondary/10 border border-secondary/20">
                      <p className="text-sm text-secondary font-semibold">Add your phone number in Profile (optional).</p>
                      <button
                        onClick={() => router.push("/profile")}
                        className="mt-3 px-5 py-3 rounded-xl bg-white/5 border border-white/10 font-bold text-white hover:bg-white/10 transition-all"
                        type="button"
                      >
                        Go to Profile
                      </button>
                    </div>
                  ) : null}

                  <button
                    disabled={
                      isPaying ||
                      items.length === 0 ||
                      !selectedDeliveryId ||
                      (selectedDelivery?.type === DeliveryType.DELIVERY &&
                        (!deliveryAddress1.trim() || !deliveryCity.trim() || !deliveryRegion.trim()))
                    }
                    onClick={async () => {
                      if (items.length === 0) return;
                      setIsPaying(true);
                      setErrorText(null);
                      setLastReference(null);
                      const isDelivery = selectedDelivery?.type === DeliveryType.DELIVERY;
                      let addressText: string | undefined = undefined;
                      if (isDelivery) {
                        const a1 = deliveryAddress1.trim();
                        const a2 = deliveryAddress2.trim();
                        const city = deliveryCity.trim();
                        const region = deliveryRegion.trim();
                        if (!a1 || !city || !region) {
                          setErrorText("Delivery address, city, and region are required.");
                          setIsPaying(false);
                          return;
                        }
                        const lines: string[] = [];
                        lines.push([a1, a2].filter(Boolean).join(", "));
                        lines.push([city, region].filter(Boolean).join(", "));
                        const lm = deliveryLandmark.trim();
                        if (lm) lines.push(`Landmark: ${lm}`);
                        const ins = deliveryInstructions.trim();
                        if (ins) lines.push(`Instructions: ${ins}`);
                        const phone = (profilePhone || "").trim();
                        if (phone) lines.push(`Phone: ${phone}`);
                        addressText = lines.join("\n");

                        if (saveDeliveryToProfile) {
                          const saved = await updateProfileContact({
                            deliveryAddress1: a1,
                            deliveryAddress2: a2 || undefined,
                            deliveryCity: city,
                            deliveryRegion: region,
                            deliveryLandmark: lm || undefined,
                            deliveryInstructions: ins || undefined,
                          });
                          if (!saved.success) {
                            setErrorText(typeof (saved as any).error === "string" ? (saved as any).error : "Failed to save delivery info");
                            setIsPaying(false);
                            return;
                          }
                        }
                      }
                      const res = await createOrder({
                        items: items.map((it) => ({ productId: it.product.id, quantity: it.quantity })),
                        deliveryOptionId: selectedDeliveryId,
                        deliveryAddress: isDelivery ? addressText : undefined,
                      });
                      if (!res.success || !(res as any).data?.reference) {
                        setErrorText(typeof (res as any).error === "string" ? (res as any).error : "Checkout failed");
                        setIsPaying(false);
                        return;
                      }
                      setLastReference((res as any).data.reference);
                      const url = (res as any).data.checkoutUrl;
                      if (!url) {
                        setErrorText("Failed to start Paystack checkout");
                        setIsPaying(false);
                        return;
                      }
                      await openPaystackCheckout((res as any).data.reference, url);
                    }}
                    className="w-full py-5 rounded-full bg-primary text-on-primary font-black uppercase tracking-widest text-sm shadow-[0_0_20px_rgba(143,245,255,0.3)] hover:brightness-110 active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-3 disabled:opacity-60 disabled:hover:brightness-100"
                    type="button"
                  >
                    <Lock className="h-5 w-5" />
                    {isPaying ? "Opening Paystack…" : "Pay Now"}
                  </button>

                  {isPaying && lastReference ? (
                    <div className="mt-4 flex items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-2xl px-5 py-4">
                      <p className="text-xs text-on-surface-variant font-bold">
                        Waiting for payment confirmation…
                      </p>
                      <button
                        onClick={async () => {
                          try {
                            const rr = await fetch(
                              `/api/paystack/verify?reference=${encodeURIComponent(lastReference)}&_t=${Date.now()}`,
                              { cache: "no-store" }
                            ).then((r) => r.json());
                            if (rr?.success) {
                              router.push(`/checkout/verify?reference=${encodeURIComponent(lastReference)}`);
                              return;
                            }
                            setErrorText(rr?.error || "Payment not confirmed yet");
                          } catch {
                            setErrorText("Payment not confirmed yet");
                          }
                        }}
                        className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all"
                        type="button"
                      >
                        Confirm Now
                      </button>
                    </div>
                  ) : null}
                  
                  <p className="text-center mt-6 flex items-center justify-center gap-2 text-[0.65rem] text-on-surface-variant font-bold tracking-widest uppercase">
                    <Shield className="h-3 w-3 text-primary" />
                    256-bit SSL encrypted connection
                  </p>
                </motion.div>

                <div className="glass-card p-6 rounded-xl inner-glow border border-white/5 flex gap-4">
                  <div className="w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="text-secondary h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">Authentic Guarantee</h4>
                    <p className="text-xs text-on-surface-variant leading-relaxed">Every Lumina device is tracked via blockchain for 100% authenticity verification.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full rounded-t-[3rem] mt-20 bg-surface-container flex flex-col md:flex-row justify-between items-center px-6 sm:px-10 lg:px-12 py-12 sm:py-16 gap-8 border-t border-outline-variant/30">
        <div className="flex flex-col items-center md:items-start gap-2">
          <span className="text-lg font-black text-on-surface tracking-tighter uppercase">{systemName}</span>
          <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">{storefrontFooterText || `© 2024 ${systemName} Ghana.`}</p>
        </div>
        <div className="flex gap-8 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">
          <a className="hover:text-primary transition-colors" href="#">Support</a>
          <a className="hover:text-primary transition-colors" href="#">Warranty</a>
          <a className="hover:text-primary transition-colors" href="#">Privacy</a>
        </div>
      </footer>
    </div>
  );
}
