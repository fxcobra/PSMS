"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { Smartphone, CheckCircle2, FileText, ArrowRight, Fingerprint, Package, Globe } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getProductsByIds, listLatestProducts } from "@/app/actions/products";

export default function CompareClient() {
  const { systemName } = useConfig();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const idsParam = searchParams.get("ids") || "";
      const ids = idsParam.split(",").map((x) => x.trim()).filter(Boolean);
      const res = ids.length ? await getProductsByIds(ids) : await listLatestProducts(3);
      if (!mounted) return;
      setProducts(res.success ? (res.data as any) : []);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [searchParams]);

  const slots = useMemo(() => products.slice(0, 3), [products]);

  const maskIdentifier = (v: unknown) => {
    const s = String(v || "").trim();
    if (!s) return "—";
    if (s.length <= 4) return "••••";
    return `•••• •••• ${s.slice(-4)}`;
  };

  const columns = useMemo(() => {
    const base = [
      { key: "c1", color: "primary" as const, label: "1" },
      { key: "c2", color: "secondary" as const, label: "2" },
      { key: "c3", color: "neutral" as const, label: "3" },
    ];
    return base.map((c, idx) => ({ ...c, product: slots[idx] || null }));
  }, [slots]);

  const headerClass = (color: "primary" | "secondary" | "neutral") =>
    color === "primary" ? "text-primary" : color === "secondary" ? "text-secondary" : "text-white";

  const iconClass = (color: "primary" | "secondary" | "neutral") =>
    color === "primary" ? "bg-primary/10 text-primary" : color === "secondary" ? "bg-secondary/10 text-secondary" : "bg-white/5 text-white/70";

  const tagClass = (color: "primary" | "secondary" | "neutral") =>
    color === "primary"
      ? "bg-primary/10 text-primary border-primary/20"
      : color === "secondary"
        ? "bg-secondary/10 text-secondary border-secondary/20"
        : "bg-white/5 text-white border-white/10";

  const rows = useMemo(() => {
    const getStorage = (p: any) => p?.storage || "—";
    const getRam = (p: any) => p?.ram || "—";
    const getPrice = (p: any) => (p?.price != null ? `₵ ${Number(p.price).toLocaleString()}` : "—");

    return [
      { spec: "Brand", icon: Globe, get: (p: any) => p?.brand || "—" },
      { spec: "Model", icon: Smartphone, get: (p: any) => p?.name || "—" },
      { spec: "Identifier", icon: Fingerprint, get: (p: any) => maskIdentifier(p?.identifier), mono: true },
      { spec: "Storage", icon: Package, get: getStorage },
      { spec: "RAM", icon: Package, get: getRam },
      { spec: "Condition", icon: CheckCircle2, get: (p: any) => p?.grade || "—", tag: true },
      { spec: "Retail Price", icon: FileText, get: getPrice },
    ];
  }, []);

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />
      
      <main className="pt-24 pb-32 px-4 md:px-12 max-w-[1800px] mx-auto relative overflow-hidden">
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_#0e0e0e_0%,_transparent_50%),radial-gradient(at_100%_0%,_#390050_0%,_transparent_50%),radial-gradient(at_100%_100%,_#005d63_0%,_transparent_50%)] opacity-40" />
        </div>

        <div className="relative z-10">
          <header className="mb-16 text-center md:text-left pt-8">
            <motion.span 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-block px-4 py-1 rounded-full bg-secondary-container/20 text-secondary text-[10px] font-bold uppercase tracking-[0.2em] mb-4 border border-secondary/20"
            >
              Comparison Suite
            </motion.span>
            <motion.h1 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-5xl md:text-7xl font-bold font-headline tracking-tighter mb-6 leading-none text-white"
            >
              Compare <span className="text-primary">Devices</span>
            </motion.h1>
            <p className="text-on-surface-variant text-lg max-w-2xl">Side-by-side comparison for up to 3 items. Defaults to your latest inventory.</p>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            <div className="lg:col-span-3 bg-surface-container-low/40 border border-white/5 rounded-2xl overflow-hidden inner-glow">
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/5">
                {columns.map((c) => (
                  <div key={c.key} className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className={`text-xs font-black uppercase tracking-widest ${headerClass(c.color)}`}>Slot {c.label}</div>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconClass(c.color)}`}>
                        <Smartphone className="h-5 w-5" />
                      </div>
                    </div>
                    {isLoading ? (
                      <p className="text-on-surface-variant font-bold">Loading…</p>
                    ) : c.product ? (
                      <div className="space-y-1">
                        <p className="text-lg font-black text-white">{c.product.name}</p>
                        <p className="text-xs text-on-surface-variant">{c.product.brand}</p>
                        <Link href={`/products/${c.product.id}`} className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary mt-3 hover:underline">
                          View <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    ) : (
                      <p className="text-on-surface-variant font-bold">Empty slot</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="divide-y divide-white/5">
                {rows.map((row) => (
                  <div key={row.spec} className="grid grid-cols-1 md:grid-cols-12 gap-4 px-6 py-5 items-center">
                    <div className="md:col-span-3 flex items-center gap-3 text-on-surface-variant font-bold">
                      <row.icon className="h-4 w-4" />
                      {row.spec}
                    </div>
                    {columns.map((c) => (
                      <div key={`${row.spec}-${c.key}`} className="md:col-span-3">
                        {c.product ? (
                          row.tag ? (
                            <span className={`inline-flex text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${tagClass(c.color)}`}>
                              {row.get(c.product)}
                            </span>
                          ) : (
                            <span className={`${row.mono ? "font-mono" : ""} text-sm font-bold text-white`}>{row.get(c.product)}</span>
                          )
                        ) : (
                          <span className="text-on-surface-variant font-bold">—</span>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <aside className="bg-surface-container-low/40 border border-white/5 rounded-2xl p-6 inner-glow">
              <p className="text-xs font-black uppercase tracking-widest text-on-surface-variant mb-3">Tip</p>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                To compare specific products, pass ids as a comma-separated list:
              </p>
              <p className="mt-3 text-xs font-mono text-white/80 bg-white/5 border border-white/10 rounded-xl p-3">/products/compare?ids=...</p>
              <p className="mt-6 text-xs font-black uppercase tracking-widest text-on-surface-variant mb-3">System</p>
              <p className="text-sm text-white font-bold">{systemName}</p>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
