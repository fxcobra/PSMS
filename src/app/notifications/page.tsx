"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Bell, 
  Package, 
  Truck, 
  CheckCircle2, 
  ArrowRight, 
  Archive, 
  Settings,
  Smartphone
} from "lucide-react";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import { getNotifications } from "@/app/actions/notifications";
import Link from "next/link";

export default function NotificationCenter() {
  const { isSidebarMinimized } = useConfig();
  const [items, setItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const res = await getNotifications();
      if (!mounted) return;
      setItems(res.success ? (res.data as any) : []);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const mapped = useMemo(() => {
    const now = Date.now();
    return items.map((n) => {
      const createdAt = new Date(n.createdAt);
      const ageMs = now - createdAt.getTime();
      const isLive = ageMs < 15 * 60 * 1000;
      const kind = String(n.kind || "");
      const icon =
        kind === "batch" ? Package : kind === "payment" ? CheckCircle2 : kind === "order" ? Truck : Smartphone;
      const color = kind === "payment" ? "primary" : kind === "order" ? "secondary" : "primary";
      const classes =
        color === "primary"
          ? { border: "hover:border-primary/30", glow: "bg-primary/5", icon: "bg-primary/10 text-primary", link: "text-primary" }
          : { border: "hover:border-secondary/30", glow: "bg-secondary/5", icon: "bg-secondary/10 text-secondary", link: "text-secondary" };
      return {
        id: n.id,
        title: n.title,
        desc: n.desc,
        time: createdAt.toLocaleString(),
        href: n.href as string | undefined,
        Icon: icon,
        classes,
        isLive,
      };
    });
  }, [items]);

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-32 px-6 md:px-10 max-w-[1800px] mx-auto pb-24 transition-all duration-500`}>
        {/* Hero Header */}
        <div className="relative mb-16 overflow-hidden">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
          <div className="absolute -top-12 right-0 w-64 h-64 bg-secondary/10 blur-[100px] rounded-full pointer-events-none" />
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 relative z-10">
            <div>
              <span className="text-secondary font-bold tracking-[0.2em] text-[10px] uppercase mb-4 block">Communication Portal</span>
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-3xl sm:text-4xl md:text-6xl font-black tracking-tighter text-on-surface mb-4"
              >
                Notification <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Center</span>
              </motion.h1>
              <p className="text-on-surface-variant max-w-md text-lg leading-relaxed font-medium">
                Real-time updates for your operations. Your operational heartbeat in one place.
              </p>
            </div>
            
            <div className="flex gap-4">
              <button className="px-6 py-4 bg-surface-container-high inner-glow glass-card rounded-full text-sm font-bold uppercase tracking-widest hover:bg-surface-container-highest transition-all duration-300 flex items-center gap-2 group">
                <Archive className="h-4 w-4 text-on-surface-variant group-hover:text-white transition-colors" />
                Archive All
              </button>
              <button className="px-8 py-4 bg-primary text-on-primary font-bold rounded-full text-sm uppercase tracking-widest hover:shadow-[0_0_30px_rgba(143,245,255,0.4)] transition-all duration-300 flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Settings
              </button>
            </div>
          </div>
        </div>

        {/* Notification List */}
        <div className="space-y-6">
          <AnimatePresence>
            {isLoading ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-surface-container/40 inner-glow backdrop-blur-3xl p-10 rounded-xl border border-white/5 shadow-premium"
              >
                <p className="text-on-surface-variant font-bold">Loading notifications…</p>
              </motion.div>
            ) : mapped.map((notif, i) => (
              <motion.div
                key={notif.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ scale: 1.01, x: 4 }}
                className={`group relative bg-surface-container/40 inner-glow backdrop-blur-3xl p-6 md:p-10 rounded-xl border border-white/5 ${notif.classes.border} transition-all duration-500 shadow-premium cursor-pointer`}
              >
                <div className="flex flex-col md:flex-row gap-8 items-start relative z-10">
                  <div className={`w-16 h-16 rounded-2xl ${notif.classes.icon} flex items-center justify-center group-hover:scale-110 transition-transform duration-500 shadow-inner`}>
                    <notif.Icon className="h-8 w-8" />
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
                      <h3 className="text-2xl font-bold text-white tracking-tight group-hover:text-primary transition-colors">{notif.title}</h3>
                      <span className="text-on-surface-variant text-[10px] font-black uppercase tracking-[0.2em] bg-surface-container-high px-4 py-1.5 rounded-full border border-white/5">
                        {notif.time}
                      </span>
                    </div>
                    
                    <p className="text-on-surface-variant mb-6 max-w-2xl leading-relaxed text-base font-medium">
                      {notif.desc}
                    </p>
                    
                    <div className="flex items-center gap-6">
                      {notif.href ? (
                        <Link href={notif.href} className={`text-sm font-black uppercase tracking-widest flex items-center gap-2 group/link transition-all ${notif.classes.link}`}>
                          View Details
                          <ArrowRight className="h-4 w-4 group-hover/link:translate-x-2 transition-transform" />
                        </Link>
                      ) : (
                        <span className="text-sm font-black uppercase tracking-widest flex items-center gap-2 text-on-surface-variant">
                          View Details
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      )}
                      <div className="flex items-center gap-3">
                        {notif.isLive && <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_#8ff5ff]" />}
                        <span className="text-on-tertiary-fixed-variant text-[10px] uppercase tracking-[0.3em] font-black opacity-60">
                          System
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Decorative Elements */}
                <div className={`absolute top-0 right-0 w-32 h-32 ${notif.classes.glow} blur-[60px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700`} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
