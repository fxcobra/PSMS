"use client";

import { useConfig } from "@/context/ConfigContext";
import { Search, Bell, User, Menu, X, Maximize2, LogOut, LogIn, Sun, Moon } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import SideNavBar from "./SideNavBar";
import { signOut, useSession } from "next-auth/react";
import { getNotifications } from "@/app/actions/notifications";

export default function TopAppBar() {
  const { systemName, isSidebarMinimized, setIsSidebarMinimized, theme, setTheme } = useConfig();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState<any[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { data: session } = useSession();

  const notifStorageKey = useMemo(() => {
    const id = (session?.user as any)?.id;
    return id ? `notif_last_seen_${id}` : null;
  }, [session?.user]);

  const computeUnread = (items: any[]) => {
    if (!notifStorageKey) return 0;
    let lastSeen = 0;
    try {
      lastSeen = Number(localStorage.getItem(notifStorageKey) || 0);
    } catch {
    }
    return (items || []).filter((n) => {
      const t = new Date(n?.createdAt).getTime();
      return Number.isFinite(t) && t > lastSeen;
    }).length;
  };

  const refreshNotifs = async (markSeen?: boolean) => {
    if (!(session?.user as any)?.id) {
      setNotifItems([]);
      setUnreadCount(0);
      return;
    }
    setNotifLoading(true);
    const res = await getNotifications();
    const list = res.success ? ((res.data as any[]) || []) : [];
    setNotifItems(list);
    const unread = computeUnread(list);
    setUnreadCount(unread);
    if (markSeen && notifStorageKey) {
      const newest = list.reduce((m, n) => {
        const t = new Date(n?.createdAt).getTime();
        return Number.isFinite(t) ? Math.max(m, t) : m;
      }, 0);
      if (newest > 0) {
        try {
          localStorage.setItem(notifStorageKey, String(newest));
        } catch {
        }
        setUnreadCount(0);
      }
    }
    setNotifLoading(false);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!(session?.user as any)?.id) {
        setUnreadCount(0);
        return;
      }
      const res = await getNotifications();
      if (!mounted) return;
      const list = res.success ? ((res.data as any[]) || []) : [];
      setUnreadCount(computeUnread(list));
    })();
    return () => {
      mounted = false;
    };
  }, [session?.user, notifStorageKey]);

  useEffect(() => {
    if (!isNotifOpen) return;
    let stop = false;
    refreshNotifs(true);
    const t = window.setInterval(() => {
      if (stop) return;
      refreshNotifs(true);
    }, 8000);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, [isNotifOpen]);

  return (
    <>
      <header className="fixed top-0 w-full z-[9000] bg-surface/80 backdrop-blur-2xl premium-shadow flex justify-between items-center px-6 h-20 border-b border-outline-variant/30">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsMobileMenuOpen(true)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-primary hover:bg-primary/10 transition-colors"
          >
            <Menu className="h-6 w-6" />
          </button>
          
          <button 
            onClick={() => setIsSidebarMinimized(!isSidebarMinimized)}
            className="hidden lg:flex w-10 h-10 items-center justify-center rounded-full bg-surface-container text-primary hover:bg-primary/10 transition-colors"
            title={isSidebarMinimized ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {isSidebarMinimized ? <Maximize2 className="h-5 w-5" /> : <Menu className="h-6 w-6" />}
          </button>

          <Link href="/storefront" className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">
            {systemName}
          </Link>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center bg-surface-container rounded-full px-4 py-2 border border-outline-variant/30 focus-within:ring-2 focus-within:ring-primary/30 transition-all">
            <Search className="text-on-surface-variant mr-2 h-4 w-4" />
            <input
              className="bg-transparent border-none focus:ring-0 text-sm w-64 text-on-surface outline-none"
              placeholder="Search operations..."
              type="text"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-primary hover:scale-105 transition-all duration-300"
              type="button"
              title={theme === "dark" ? "Switch to Light" : "Switch to Dark"}
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <div className="relative">
              <button
                onClick={() => setIsNotifOpen((v) => !v)}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-primary hover:scale-105 transition-all duration-300 relative"
                type="button"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-primary text-on-primary text-[10px] font-black flex items-center justify-center">
                    {Math.min(99, unreadCount)}
                  </span>
                ) : null}
              </button>

              <AnimatePresence>
                {isNotifOpen ? (
                  <>
                    <motion.button
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setIsNotifOpen(false)}
                      className="fixed inset-0 z-[9100] bg-black/30 backdrop-blur-sm"
                      type="button"
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="fixed left-4 right-4 top-24 bottom-4 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:bottom-auto sm:mt-3 sm:w-[360px] z-[9200] glass-card rounded-2xl border border-outline-variant/30 shadow-premium overflow-hidden flex flex-col"
                    >
                      <div className="px-4 py-3 border-b border-outline-variant/30 flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-widest text-on-surface">Notifications</p>
                        <button
                          onClick={() => refreshNotifs(true)}
                          className="px-3 py-2 rounded-xl bg-surface-container-high/50 border border-outline-variant/30 text-[10px] font-black uppercase tracking-widest text-on-surface-variant hover:bg-surface-container-high transition-all"
                          type="button"
                        >
                          {notifLoading ? "Loading…" : "Refresh"}
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto">
                        {notifItems.length === 0 ? (
                          <div className="px-4 py-6 text-xs text-on-surface-variant font-bold">
                            No notifications.
                          </div>
                        ) : (
                          notifItems.slice(0, 12).map((n: any) => {
                            const when = new Date(n.createdAt);
                            const timeText = Number.isNaN(when.getTime()) ? "—" : when.toLocaleString();
                            const href = typeof n.href === "string" ? n.href : "";
                            const content = (
                              <div className="px-4 py-3 border-b border-outline-variant/20 hover:bg-surface-container-high/40 transition-all">
                                <p className="text-sm font-bold text-on-surface truncate">{n.title || "Update"}</p>
                                <p className="text-xs text-on-surface-variant font-bold mt-1 line-clamp-2">{n.desc || ""}</p>
                                <p className="text-[10px] text-on-surface-variant mt-2 font-black uppercase tracking-widest">{timeText}</p>
                              </div>
                            );
                            return href ? (
                              <Link key={n.id} href={href} onClick={() => setIsNotifOpen(false)}>
                                {content}
                              </Link>
                            ) : (
                              <div key={n.id}>{content}</div>
                            );
                          })
                        )}
                      </div>

                      <div className="px-4 py-3 border-t border-outline-variant/30 flex items-center justify-between">
                        <Link
                          href="/notifications"
                          onClick={() => setIsNotifOpen(false)}
                          className="text-[10px] font-black uppercase tracking-widest text-primary hover:brightness-110 transition-all"
                        >
                          Open Center
                        </Link>
                        <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">
                          Live
                        </span>
                      </div>
                    </motion.div>
                  </>
                ) : null}
              </AnimatePresence>
            </div>
            {session ? (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen((v) => !v)}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-primary hover:scale-105 transition-all duration-300"
                >
                  <User className="h-5 w-5" />
                </button>

                <AnimatePresence>
                  {isUserMenuOpen && (
                    <>
                      <motion.button
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsUserMenuOpen(false)}
                        className="fixed inset-0 z-40"
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        className="absolute right-0 mt-3 w-72 z-50 glass-card rounded-2xl border border-outline-variant/30 p-3 shadow-premium overflow-hidden"
                      >
                        <div className="px-3 py-3 rounded-xl bg-surface-container-high/50 border border-outline-variant/30">
                          <p className="text-xs font-black text-on-surface truncate">
                            {session.user?.name || session.user?.email}
                          </p>
                          <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mt-1">
                            {(session.user as any)?.role || "USER"}
                          </p>
                        </div>

                        <div className="mt-2 space-y-1">
                          <Link
                            href="/profile"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-surface-container-high/40 transition-all text-sm font-bold text-on-surface"
                          >
                            <User className="h-4 w-4 text-primary" />
                            Profile
                          </Link>
                          <button
                            onClick={() => signOut({ callbackUrl: "/storefront" })}
                            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-surface-container-high/40 transition-all text-sm font-bold text-on-surface"
                          >
                            <LogOut className="h-4 w-4 text-error" />
                            Logout
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-primary hover:scale-105 transition-all duration-300"
                title="Login"
              >
                <LogIn className="h-5 w-5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 lg:hidden"
            />
            <motion.div 
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className={`fixed left-0 top-0 bottom-0 bg-surface z-[60] lg:hidden p-4 shadow-2xl transition-all duration-500 ${
                isSidebarMinimized ? "w-24" : "w-72"
              }`}
            >
              <div className="flex justify-between items-center mb-8 px-2">
                {!isSidebarMinimized && <span className="text-xl font-bold text-primary truncate">{systemName}</span>}
                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsSidebarMinimized(!isSidebarMinimized)}
                    className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-primary"
                  >
                    {isSidebarMinimized ? <Maximize2 className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                  </button>
                  <button 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container text-on-surface"
                  >
                    <X className="h-6 w-6" />
                  </button>
                </div>
              </div>
              <div className="h-[calc(100vh-120px)] overflow-y-auto scrollbar-hide">
                <SideNavBar isMobile isMinimized={isSidebarMinimized} />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
