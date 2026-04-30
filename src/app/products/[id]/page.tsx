"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  Smartphone, 
  Truck, 
  ShieldCheck, 
  ChevronRight, 
  ShoppingCart,
  ArrowRight,
  Maximize2,
  Package,
  CheckCircle2
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getProductById } from "@/app/actions/products";
import { useSession } from "next-auth/react";
import { InventoryStatus } from "@prisma/client";

export default function ProductDetail() {
  const { systemName, storefrontFooterText } = useConfig();
  const router = useRouter();
  const { data: session } = useSession();
  const params = useParams();
  const productId = String((params as any).id || "");
  const [product, setProduct] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutState, setCheckoutState] = useState<"idle" | "starting" | "error">("idle");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await getProductById(productId);
      if (!mounted) return;
      if (!res.success) {
        setError(typeof res.error === "string" ? res.error : "Product not found");
        setProduct(null);
        setIsLoading(false);
        return;
      }
      setProduct(res.data);
      setError(null);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [productId]);

  const images = useMemo((): string[] => {
    const fromJson = product?.images;
    if (Array.isArray(fromJson)) {
      return (fromJson as any[]).map((x) => String(x || "").trim()).filter(Boolean);
    }
    if (typeof fromJson === "string") {
      try {
        const parsed = JSON.parse(fromJson);
        if (Array.isArray(parsed)) return (parsed as any[]).map((x) => String(x || "").trim()).filter(Boolean);
      } catch {
      }
    }
    const raw = (product?.image || "").trim();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return (parsed as any[]).filter(Boolean).map((x) => String(x));
    } catch {
    }
    if (raw.includes("|")) return raw.split("|").map((s: string) => s.trim()).filter(Boolean);
    if (raw.includes(",")) return raw.split(",").map((s: string) => s.trim()).filter(Boolean);
    return [raw];
  }, [product?.images, product?.image]);

  useEffect(() => {
    if (!activeImage && images[0]) setActiveImage(images[0]);
    if (activeImage && images.length > 0 && !images.includes(activeImage)) setActiveImage(images[0]);
  }, [activeImage, images]);

  const availability = useMemo(() => {
    if (!product) return { label: "Loading", color: "bg-white/5 text-on-surface-variant", canBuy: false };
    if (product.status === InventoryStatus.SOLD) return { label: "Sold Out", color: "bg-error/10 text-error", canBuy: false };
    if (product.status === InventoryStatus.RMA) return { label: "Unavailable", color: "bg-error/10 text-error", canBuy: false };
    if ((product.quantity || 0) <= 0) return { label: "Out of Stock", color: "bg-error/10 text-error", canBuy: false };
    if (product.status === InventoryStatus.GHANA_HUB) return { label: "Available in Ghana", color: "bg-primary/10 text-primary", canBuy: true };
    if (product.status === InventoryStatus.IN_TRANSIT) return { label: "Coming Soon", color: "bg-secondary/10 text-secondary", canBuy: true };
    return { label: "In Stock", color: "bg-primary/10 text-primary", canBuy: true };
  }, [product]);

  const startCheckout = async () => {
    if (!product) return;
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

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />
      
      <main className="pt-20 min-h-screen relative overflow-hidden">
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.1)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.1)_0px,_transparent_50%)] opacity-50" />
        </div>

        {/* Hero Section */}
        <section className="relative w-full px-6 md:px-12 pt-12 pb-24 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center z-10">
          <div className="space-y-8">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="inline-flex items-center gap-3 px-4 py-2 rounded-full glass-card inner-glow border border-white/5"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
              </span>
              <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full ${availability.color}`}>
                {availability.label}
              </span>
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-5xl md:text-7xl font-bold tracking-tight text-white leading-[1.1]"
            >
              {isLoading ? "Loading…" : error ? "Product" : product?.name}
              <br />
              <span className="text-primary block mt-3 text-xl md:text-3xl font-semibold tracking-normal leading-snug">
                {product?.specs || ""}
              </span>
            </motion.h1>
            
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-on-surface-variant text-lg leading-relaxed max-w-xl"
            >
              {error ? error : product ? `${product.brand} • ${product.category} • Qty: ${product.quantity || 0}` : "Loading…"}
            </motion.p>

            {!error && product?.price != null ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="inline-flex items-end gap-3 bg-primary/10 border border-primary/20 rounded-[2rem] px-6 py-4 shadow-[0_0_60px_rgba(143,245,255,0.12)]"
              >
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-primary">Price</span>
                <span className="text-4xl md:text-5xl font-black text-white tracking-tight">
                  ₵ {Number(product.price).toLocaleString()}
                </span>
              </motion.div>
            ) : null}
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-wrap gap-4"
            >
              <button
                onClick={startCheckout}
                disabled={!availability.canBuy || checkoutState === "starting"}
                className="bg-primary hover:scale-95 transition-transform text-on-primary font-bold px-10 py-5 rounded-full text-lg shadow-[0_0_40px_rgba(143,245,255,0.3)] flex items-center gap-3 disabled:opacity-60"
              >
                {checkoutState === "starting" ? "Starting…" : "Buy Now"}
                <ArrowRight className="h-5 w-5" />
              </button>
              <button className="glass-card inner-glow hover:bg-surface-container-high transition-colors text-white font-bold px-10 py-5 rounded-full text-lg border border-white/5">
                Technical Specs
              </button>
            </motion.div>
            {checkoutError && <p className="text-error font-bold">{checkoutError}</p>}
          </div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: -6 }}
            whileHover={{ rotate: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative flex justify-center lg:justify-end"
          >
            <div className="absolute -z-10 w-[120%] h-[120%] bg-primary/10 blur-[120px] rounded-full" />
            <img 
              alt={product?.name || "Product"} 
              className="w-full max-w-lg object-contain drop-shadow-[0_35px_60px_rgba(0,0,0,0.8)]" 
              src={activeImage || product?.image || "https://lh3.googleusercontent.com/aida-public/AB6AXuAFXkeRj-t04nANpmrHIOmGIdTBnhOwJMWRzuy_-vYzbhYr0cHuiPQWsGdBu8WRQLgy2I-6zQqPqkRAa_sB3kc0-KeKCBuk8ZwdeTnhUGwEKPN_1WLdcEnS8g7z2mOiwmN2JJtPzxd5V0Uk04TnafREIhRSahINneqnUM_RoBWX401DEQy_Ng4x-3CKNuXM_W0325Vo_9PH4q8nE1Zm1q9Wf-C3jGK1n3xYUyN4ql1k6DtJtoJxUr2NM-PWYXPeubpD23PsZGqkQt4"} 
            />
            {images.length > 1 ? (
              <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-black/40 backdrop-blur-xl border border-white/10 rounded-full px-4 py-2">
                {images.slice(0, 6).map((img: string) => (
                  <button
                    key={img}
                    onClick={() => setActiveImage(img)}
                    className={`w-10 h-10 rounded-full overflow-hidden border transition-all ${img === activeImage ? "border-primary/60 ring-2 ring-primary/30" : "border-white/10 hover:border-white/20"}`}
                    type="button"
                  >
                    <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </motion.div>
        </section>

        {/* Product Details */}
        <section className="px-6 md:px-12 py-12 grid grid-cols-1 md:grid-cols-12 gap-6 relative z-10">
          <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              { title: "Storage", desc: product?.storage || "—", icon: Package },
              { title: "RAM", desc: product?.ram || "—", icon: Package },
              { title: "Condition", desc: product?.grade || "—", icon: CheckCircle2 },
              { title: "Retail Price", desc: product?.price != null ? `₵ ${Number(product.price).toLocaleString()}` : "—", icon: ShoppingCart },
            ].map((spec, i) => (
              <motion.div 
                key={spec.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="glass-card inner-glow p-8 rounded-xl flex flex-col justify-between border border-white/5 hover:bg-white/5 transition-all"
              >
                <spec.icon className="text-primary h-10 w-10 mb-6" />
                <div>
                  <h3 className="text-xl font-bold mb-2 text-white">{spec.title}</h3>
                  <p className="text-on-surface-variant text-sm leading-relaxed">{spec.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="md:col-span-4 glass-card inner-glow p-8 rounded-xl relative overflow-hidden flex flex-col border border-white/5"
          >
            <h3 className="text-xl font-bold mb-1 text-white">Inventory</h3>
            <p className="text-on-surface-variant text-[10px] uppercase tracking-widest font-bold mb-8">Availability</p>

            <div className="space-y-5">
              <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                <span className="text-sm font-medium text-on-surface-variant">Quantity</span>
                <span className="text-lg font-black text-white">{product?.quantity ?? 0}</span>
              </div>
              <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                <span className="text-sm font-medium text-on-surface-variant">Location</span>
                <span className="text-sm font-black text-white">{product?.location || "—"}</span>
              </div>
              <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                <span className="text-sm font-medium text-on-surface-variant">Status</span>
                <span className="text-sm font-black text-primary">{product?.status || "—"}</span>
              </div>
            </div>
          </motion.div>
        </section>

        {product?.status !== InventoryStatus.GHANA_HUB ? (
          <>
            <section className="px-6 md:px-12 py-12 relative z-10">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="glass-card inner-glow rounded-xl p-8 flex flex-col md:flex-row items-center justify-between gap-8 border border-white/5 shadow-2xl"
              >
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                    <Truck className="text-primary h-8 w-8" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-white">Shipping Logistics</h4>
                    <p className="text-on-surface-variant text-sm">
                      Current Status:{" "}
                      <span className="text-secondary font-bold">
                        {product?.status === InventoryStatus.IN_TRANSIT ? "In Transit from China" : "In China Warehouse"}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-1 max-w-md items-center gap-2 px-4">
                  <div className="h-1 flex-1 bg-primary rounded-full shadow-[0_0_10px_rgba(143,245,255,0.5)]" />
                  <div className="h-1 flex-1 bg-primary rounded-full shadow-[0_0_10px_rgba(143,245,255,0.5)]" />
                  <div className="h-1 flex-1 bg-outline-variant rounded-full" />
                  <div className="h-1 flex-1 bg-outline-variant rounded-full" />
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-on-surface-variant uppercase font-bold mb-1 tracking-widest">Estimated Arrival</p>
                  <p className="text-lg font-bold text-white">—</p>
                </div>
              </motion.div>
            </section>

            <section className="px-6 md:px-12 py-12 relative z-10">
              <div className="w-full h-80 glass-card rounded-xl overflow-hidden relative border border-white/5">
                <img 
                  alt="Global Supply Chain Map" 
                  className="w-full h-full object-cover opacity-40 grayscale" 
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDFla0rjgIlYNMygi6Kp73VGfcVgadOfozsRD6wcf5rv9A3nKazCTLlPSdYz9SQAv41IV2JxHiC2FPakwBybgBu71wOnwncqUPNyCkeAk3azY8AtUIMmJyVGyMstmQUau7d2urvQ8mABsXDS3YVy_e8TeLqMSqmpoc5-cTcogvyuV_e6qtyRPU6zF5DNHgMoWlAJHl7C5hEIYszdr5nQAFJBkFG4yB_D4vUq1bkGZiXrLZ6P9zZ9atnWB4ejvjHExVi829OIosghUU" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface to-transparent" />
                <div className="absolute bottom-10 left-10">
                  <p className="text-primary text-[10px] font-bold uppercase tracking-[0.3em] mb-2">Origin Point</p>
                  <p className="text-3xl font-black text-white italic tracking-tighter">SHENZHEN HUB</p>
                </div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                  <div className="relative">
                    <div className="w-4 h-4 bg-primary rounded-full shadow-[0_0_20px_rgba(143,245,255,0.8)] animate-pulse" />
                    <div className="absolute inset-0 w-4 h-4 bg-primary/40 rounded-full animate-ping" />
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="w-full rounded-t-[3rem] mt-20 bg-surface-container border-t border-outline-variant/30 flex flex-col md:flex-row justify-between items-center px-6 sm:px-10 lg:px-12 py-12 sm:py-16 gap-8">
        <div className="flex flex-col gap-4 text-center md:text-left">
          <div className="text-xl font-black text-on-surface tracking-tighter uppercase">{systemName}</div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">
            {storefrontFooterText || `© 2024 ${systemName} Ghana.`}
          </p>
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
