"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, MessageCircle, Package, CheckCircle2, BadgeInfo } from "lucide-react";

export default function PreorderShowcaseDetail() {
  const { systemName, storefrontFooterText, storefrontSocials } = useConfig();
  const params = useParams();
  const router = useRouter();
  const id = String((params as any)?.id || "");

  const [item, setItem] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  const whatsappLink = useMemo(() => {
    const s = storefrontSocials as any;
    return String(s?.whatsapp || "").trim();
  }, [storefrontSocials]);

  const fallbackContactLink = useMemo(() => {
    const s = storefrontSocials as any;
    return String(s?.website || s?.facebook || s?.instagram || s?.x || "").trim();
  }, [storefrontSocials]);

  const appendWhatsappText = (base: string, text: string) => {
    const b = String(base || "").trim();
    if (!b) return b;
    const sep = b.includes("?") ? "&" : "?";
    return `${b}${sep}text=${encodeURIComponent(text)}`;
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/preorder-showcase/${encodeURIComponent(id)}`, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!mounted) return;
        if (!json?.success) {
          setItem(null);
          setError(typeof json?.error === "string" ? json.error : "Not found");
          setIsLoading(false);
          return;
        }
        setItem(json.data);
        setError(null);
        setIsLoading(false);
      } catch {
        if (!mounted) return;
        setItem(null);
        setError("Failed to load");
        setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  const images = useMemo((): string[] => {
    const list: string[] = [];
    const raw = item?.image ? String(item.image).trim() : "";
    if (raw) list.push(raw);
    const j = item?.images;
    if (Array.isArray(j)) {
      for (const x of j) {
        const s = String(x || "").trim();
        if (s && !list.includes(s)) list.push(s);
      }
    }
    return list;
  }, [item?.image, item?.images]);

  useEffect(() => {
    if (!activeImage && images[0]) setActiveImage(images[0]);
    if (activeImage && images.length > 0 && !images.includes(activeImage)) setActiveImage(images[0]);
  }, [activeImage, images]);

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />

      <main className="pt-20 min-h-screen relative overflow-hidden">
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.1)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.1)_0px,_transparent_50%)] opacity-50" />
        </div>

        <section className="relative w-full px-6 md:px-12 pt-12 pb-24 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center z-10">
          <div className="space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-3 px-4 py-2 rounded-full glass-card inner-glow border border-white/5"
            >
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-secondary">Preorder</span>
              {item?.grade ? (
                <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-secondary/10 text-secondary border border-secondary/20">
                  {String(item.grade)}
                </span>
              ) : null}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-5xl md:text-7xl font-bold tracking-tight text-white leading-[1.1]"
            >
              {isLoading ? "Loading…" : error ? "Preorder" : item?.name}
              <br />
              <span className="text-primary block mt-3 text-xl md:text-3xl font-semibold tracking-normal leading-snug">
                {item?.specs || ""}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-on-surface-variant text-lg leading-relaxed max-w-xl"
            >
              {error ? error : item ? `${item.brand} • ${item.category}` : "Loading…"}
            </motion.p>

            {item?.price != null ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="inline-flex items-end gap-3 bg-primary/10 border border-primary/20 rounded-[2rem] px-6 py-4 shadow-[0_0_60px_rgba(143,245,255,0.12)]"
              >
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-primary">Price</span>
                <span className="text-4xl md:text-5xl font-black text-white tracking-tight">
                  ₵ {Number(item.price).toLocaleString()}
                </span>
              </motion.div>
            ) : null}

            {item?.description ? (
              <div className="glass-card inner-glow border border-white/5 rounded-2xl p-6">
                <p className="text-sm text-on-surface-variant font-bold whitespace-pre-wrap">{String(item.description)}</p>
              </div>
            ) : null}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-wrap gap-4"
            >
              <button
                onClick={() => {
                  const link = whatsappLink || fallbackContactLink;
                  if (!link) return;
                  if (whatsappLink) {
                    const msg = `Hello, I'm interested in this preorder device: ${String(item?.name || "").trim()}.\n\nLink: ${window.location.href}`;
                    window.open(appendWhatsappText(whatsappLink, msg), "_blank", "noopener,noreferrer");
                    return;
                  }
                  window.open(link, "_blank", "noopener,noreferrer");
                }}
                disabled={!whatsappLink && !fallbackContactLink}
                className="bg-primary hover:scale-95 transition-transform text-on-primary font-bold px-10 py-5 rounded-full text-lg shadow-[0_0_40px_rgba(143,245,255,0.3)] flex items-center gap-3 disabled:opacity-60"
                type="button"
              >
                Contact Shop
                <MessageCircle className="h-5 w-5" />
              </button>
              <button
                onClick={() => router.push("/storefront")}
                className="glass-card inner-glow hover:bg-surface-container-high transition-colors text-white font-bold px-10 py-5 rounded-full text-lg border border-white/5 flex items-center gap-3"
                type="button"
              >
                Back to Storefront
                <ArrowRight className="h-5 w-5" />
              </button>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: -6 }}
            whileHover={{ rotate: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative flex justify-center lg:justify-end"
          >
            <div className="absolute -z-10 w-[120%] h-[120%] bg-primary/10 blur-[120px] rounded-full" />
            <div className="w-full max-w-lg">
              {activeImage ? (
                <img
                  alt={item?.name || "Preorder"}
                  className="w-full object-contain drop-shadow-[0_35px_60px_rgba(0,0,0,0.8)]"
                  src={activeImage}
                />
              ) : (
                <div className="w-full aspect-square rounded-3xl border border-white/10 bg-white/5" />
              )}
              {images.length > 1 ? (
                <div className="mt-6 flex flex-wrap items-center gap-3 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-3">
                  {images.slice(0, 8).map((img: string) => (
                    <button
                      key={img}
                      onClick={() => setActiveImage(img)}
                      className={`w-12 h-12 rounded-xl overflow-hidden border transition-all ${img === activeImage ? "border-primary/60 ring-2 ring-primary/30" : "border-white/10 hover:border-white/20"}`}
                      type="button"
                    >
                      <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </motion.div>
        </section>

        {!isLoading && !error && item ? (
          <section className="px-6 md:px-12 py-12 grid grid-cols-1 md:grid-cols-12 gap-6 relative z-10">
            <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                { title: "Storage", desc: item?.storage || "—", icon: Package },
                { title: "RAM", desc: item?.ram || "—", icon: Package },
                { title: "Condition", desc: item?.grade || "—", icon: CheckCircle2 },
                { title: "Price", desc: item?.price != null ? `₵ ${Number(item.price).toLocaleString()}` : "Contact", icon: CheckCircle2 },
              ].map((spec, i) => (
                <motion.div
                  key={spec.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="glass-card inner-glow p-8 rounded-xl flex flex-col justify-between border border-white/5 hover:bg-white/5 transition-all"
                >
                  <spec.icon className="text-primary h-10 w-10 mb-6" />
                  <div>
                    <h3 className="text-xl font-bold mb-2 text-white">{spec.title}</h3>
                    <p className="text-on-surface-variant text-sm leading-relaxed break-words">{String(spec.desc || "—")}</p>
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
              <h3 className="text-xl font-bold mb-1 text-white">Preorder Info</h3>
              <p className="text-on-surface-variant text-[10px] uppercase tracking-widest font-bold mb-8">Details</p>

              <div className="space-y-5">
                <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                  <span className="text-sm font-medium text-on-surface-variant">Brand</span>
                  <span className="text-sm font-black text-white">{String(item?.brand || "—")}</span>
                </div>
                <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                  <span className="text-sm font-medium text-on-surface-variant">Category</span>
                  <span className="text-sm font-black text-white">{String(item?.category || "—")}</span>
                </div>
                <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                  <span className="text-sm font-medium text-on-surface-variant">Listed</span>
                  <span className="text-sm font-black text-white">
                    {item?.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—"}
                  </span>
                </div>
              </div>

              <div className="mt-8 bg-primary/10 border border-primary/20 rounded-2xl p-5 flex items-start gap-3">
                <BadgeInfo className="h-5 w-5 text-primary mt-0.5" />
                <p className="text-xs font-bold text-on-surface-variant">
                  Preorders are display-only. Use Contact Shop to buy.
                </p>
              </div>
            </motion.div>
          </section>
        ) : null}

        <footer className="w-full rounded-t-[3rem] mt-20 bg-surface-container border-t border-outline-variant/30 flex flex-col md:flex-row justify-between items-center px-6 sm:px-10 lg:px-12 py-12 sm:py-16 gap-8">
          <div className="flex flex-col items-center md:items-start gap-2">
            <span className="text-lg font-black text-on-surface tracking-tighter uppercase">{systemName}</span>
            <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">{storefrontFooterText || `© 2024 ${systemName} Ghana.`}</p>
          </div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">
            Preorders are display-only. Contact the shop to purchase.
          </div>
        </footer>
      </main>
    </div>
  );
}
