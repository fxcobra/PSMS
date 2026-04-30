"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Scan, 
  CheckCircle2, 
  Smartphone, 
  Tablet, 
  User, 
  History, 
  MoreVertical,
  ShieldCheck,
  Clock,
  QrCode,
  X,
  Search as SearchIcon,
  ChevronLeft,
  ChevronRight,
  Filter
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useConfig } from "@/context/ConfigContext";
import { listPickupQueue, listRecentDelivered, lookupOrderForFulfillment, markOrderDelivered, listAllOrders } from "@/app/actions/fulfillment";
import { OrderStatus } from "@prisma/client";

export default function AgentFulfillment() {
  const { isSidebarMinimized } = useConfig();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"terminal" | "orders">("terminal");
  
  // Terminal state
  const [queue, setQueue] = useState<any[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [scanQuery, setScanQuery] = useState("");
  const [isDelivering, setIsDelivering] = useState(false);

  // Orders list state
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersSearch, setOrdersSearch] = useState("");
  const [ordersStatus, setOrdersStatus] = useState<OrderStatus | "">("");
  const [isOrdersLoading, setIsOrdersLoading] = useState(false);
  const [menu, setMenu] = useState<{ id: string; order: any } | null>(null);

  useEffect(() => {
    const onDown = () => setMenu(null);
    window.addEventListener("click", onDown);
    return () => window.removeEventListener("click", onDown);
  }, []);

  const refreshTerminal = async () => {
    const [q, r] = await Promise.all([listPickupQueue(), listRecentDelivered()]);
    setQueue(q.success ? (q.data as any) : []);
    setRecent(r.success ? (r.data as any) : []);
    setIsLoading(false);
  };

  const refreshOrders = async () => {
    setIsOrdersLoading(true);
    const res = await listAllOrders({ page: ordersPage, take: 20, search: ordersSearch.trim(), status: ordersStatus as any });
    if (res.success) {
      setAllOrders(res.data || []);
      setOrdersTotal(res.total || 0);
      setError(null);
    } else {
      setAllOrders([]);
      setOrdersTotal(0);
      setError(typeof res.error === "string" ? res.error : "Failed to list orders");
    }
    setIsOrdersLoading(false);
  };

  useEffect(() => {
    if (activeTab === "terminal") {
      refreshTerminal();
    } else {
      refreshOrders();
    }
  }, [activeTab, ordersPage, ordersStatus]);

  useEffect(() => {
    if (activeTab === "orders") {
      const t = setTimeout(() => refreshOrders(), 500);
      return () => clearTimeout(t);
    }
  }, [ordersSearch]);

  const queueCount = useMemo(() => queue.length, [queue]);
  const selectedProduct = selectedOrder?.products?.[0] || selectedOrder?.items?.[0]?.product;

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />
      
      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-12 px-6 lg:pr-8 transition-all duration-500`}>
        <div className="max-w-[1800px] mx-auto w-full">
          {/* Hero Header */}
          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="text-primary text-xs font-bold uppercase tracking-widest bg-primary/10 px-3 py-1 rounded-full">Active Session</span>
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-4xl md:text-5xl font-extrabold tracking-tight mt-4 text-white"
              >
                Agent Fulfillment
              </motion.h1>
              <p className="text-on-surface-variant mt-2 max-w-md">Real-time terminal for device verification and order management.</p>
            </div>
            
            {activeTab === "terminal" && (
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsScanOpen(true)}
                className="group relative overflow-hidden bg-primary px-8 py-5 rounded-xl flex items-center gap-4 text-on-primary-container font-black text-lg shadow-lg"
              >
                <Scan className="h-8 w-8" />
                <span>Lookup Order / ID</span>
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              </motion.button>
            )}
          </div>

          <div className="flex gap-4 mb-8 border-b border-white/10 pb-4">
            <button
              onClick={() => setActiveTab("terminal")}
              className={`px-6 py-2 rounded-full font-bold text-sm transition-all ${
                activeTab === "terminal" ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface hover:bg-surface-bright"
              }`}
            >
              Fulfillment Terminal
            </button>
            <button
              onClick={() => { setActiveTab("orders"); setOrdersPage(1); }}
              className={`px-6 py-2 rounded-full font-bold text-sm transition-all ${
                activeTab === "orders" ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface hover:bg-surface-bright"
              }`}
            >
              All Orders
            </button>
          </div>

          {activeTab === "orders" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-surface-container p-4 rounded-2xl border border-white/5">
                <div className="relative flex-1 w-full max-w-md">
                  <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-on-surface-variant" />
                  <input
                    type="text"
                    placeholder="Search by ID, Paystack Ref, Customer Name..."
                    value={ordersSearch}
                    onChange={(e) => {
                      setOrdersSearch(e.target.value);
                      setOrdersPage(1);
                    }}
                    className="w-full bg-surface-container-high text-white placeholder-on-surface-variant rounded-xl pl-12 pr-4 py-3 border border-white/10 focus:border-primary focus:outline-none transition-colors"
                  />
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                  <div className="flex items-center gap-2 bg-surface-container-high rounded-xl px-4 border border-white/10">
                    <Filter className="h-4 w-4 text-on-surface-variant" />
                    <select
                      value={ordersStatus}
                      onChange={(e) => { setOrdersStatus(e.target.value as any); setOrdersPage(1); }}
                      className="bg-transparent text-white py-3 outline-none appearance-none cursor-pointer min-w-[120px]"
                    >
                      <option value="" className="bg-surface">All Statuses</option>
                      {Object.values(OrderStatus).map(st => (
                        <option key={st} value={st} className="bg-surface">{st}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="glass-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 bg-white/5">
                        <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Order ID / Ref</th>
                        <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Customer</th>
                        <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Amount</th>
                        <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Status</th>
                        <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Date</th>
                        <th className="p-4 text-xs font-bold text-on-surface-variant uppercase tracking-wider text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {allOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-white/5 transition-colors">
                          <td className="p-4">
                            <p className="font-mono text-white text-sm">#{o.id.slice(0, 8).toUpperCase()}</p>
                            <p className="text-xs text-on-surface-variant font-mono truncate max-w-[150px]">{o.paymentId || "—"}</p>
                          </td>
                          <td className="p-4">
                            <p className="text-white text-sm font-medium">{o.customer?.name || "—"}</p>
                            <p className="text-xs text-on-surface-variant">{o.customer?.email || "—"}</p>
                          </td>
                          <td className="p-4">
                            <p className="text-white text-sm font-bold">GH₵ {Number(o.totalAmount).toLocaleString()}</p>
                          </td>
                          <td className="p-4">
                            <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider ${
                              o.status === "DELIVERED" ? "bg-secondary/20 text-secondary" :
                              o.status === "PAID" ? "bg-primary/20 text-primary" :
                              o.status === "DISPATCHED" ? "bg-tertiary/20 text-tertiary" :
                              "bg-surface-container-highest text-on-surface-variant"
                            }`}>
                              {o.status}
                            </span>
                          </td>
                          <td className="p-4">
                            <p className="text-white text-sm">{new Date(o.createdAt).toLocaleDateString()}</p>
                            <p className="text-xs text-on-surface-variant">{new Date(o.createdAt).toLocaleTimeString()}</p>
                          </td>
                          <td className="p-4 text-right relative">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenu({ id: o.id, order: o });
                              }}
                              className="p-2 rounded-lg bg-surface-container hover:bg-surface-bright transition-colors"
                              type="button"
                            >
                              <MoreVertical className="h-5 w-5" />
                            </button>
                            {menu?.id === o.id ? (
                              <div className="absolute right-4 top-14 w-56 bg-surface-container border border-white/10 rounded-xl overflow-hidden shadow-2xl z-20">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMenu(null);
                                    const isPos = String(o.paymentId || "").startsWith("POS-");
                                    router.push(isPos ? `/orders/receipt/${o.id}/pos` : `/orders/receipt/${o.id}`);
                                  }}
                                  className="w-full px-4 py-3 text-left text-sm font-bold text-white hover:bg-white/5 transition-all"
                                  type="button"
                                >
                                  View Receipt
                                </button>
                                {o.status !== "DELIVERED" ? (
                                  <button
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      setMenu(null);
                                      await markOrderDelivered(o.id);
                                      await refreshOrders();
                                      await refreshTerminal();
                                    }}
                                    className="w-full px-4 py-3 text-left text-sm font-bold text-white hover:bg-white/5 transition-all"
                                    type="button"
                                  >
                                    Mark Delivered
                                  </button>
                                ) : null}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const text = String(o.paymentId || o.id);
                                    navigator.clipboard.writeText(text).catch(() => {});
                                    setMenu(null);
                                  }}
                                  className="w-full px-4 py-3 text-left text-sm font-bold text-white hover:bg-white/5 transition-all"
                                  type="button"
                                >
                                  Copy Ref
                                </button>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                      {allOrders.length === 0 && !isOrdersLoading && (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-on-surface-variant">No orders found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                
                {/* Pagination */}
                {ordersTotal > 0 && (
                  <div className="p-4 border-t border-white/5 flex items-center justify-between bg-surface-container-low">
                    <p className="text-sm text-on-surface-variant">
                      Showing <span className="text-white font-medium">{(ordersPage - 1) * 20 + 1}</span> to <span className="text-white font-medium">{Math.min(ordersPage * 20, ordersTotal)}</span> of <span className="text-white font-medium">{ordersTotal}</span>
                    </p>
                    <div className="flex gap-2">
                      <button
                        disabled={ordersPage === 1}
                        onClick={() => setOrdersPage(p => p - 1)}
                        className="p-2 rounded-lg bg-surface-container hover:bg-surface-bright disabled:opacity-50 transition-colors"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        disabled={ordersPage * 20 >= ordersTotal}
                        onClick={() => setOrdersPage(p => p + 1)}
                        className="p-2 rounded-lg bg-surface-container hover:bg-surface-bright disabled:opacity-50 transition-colors"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Dashboard Layout: Bento Grid */}
          {activeTab === "terminal" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left: Verification Panel */}
            <div className="lg:col-span-2 space-y-8">
              {/* Current Scan Target */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="glass-card rounded-xl p-8 border-l-4 border-primary relative overflow-hidden inner-glow"
              >
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <QrCode className="h-32 w-32" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-2 text-primary mb-6">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-widest">Awaiting Verification</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <div>
                        <p className="text-on-surface-variant text-xs uppercase font-bold tracking-wider">Device Details</p>
                        <h3 className="text-2xl font-bold text-white mt-1">{selectedProduct?.name || "No order selected"}</h3>
                        <p className="text-primary font-mono mt-1">ID: {selectedProduct?.identifier || "—"}</p>
                      </div>
                      <div className="flex gap-4">
                        <div className="bg-surface-container rounded-lg p-3 flex-1 border border-white/5">
                          <p className="text-on-surface-variant text-[10px] uppercase font-bold">Storage</p>
                          <p className="text-white font-semibold">{selectedProduct?.storage || "—"}</p>
                        </div>
                        <div className="bg-surface-container rounded-lg p-3 flex-1 border border-white/5">
                          <p className="text-on-surface-variant text-[10px] uppercase font-bold">RAM</p>
                          <p className="text-white font-semibold">{selectedProduct?.ram || "—"}</p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-surface-container-high rounded-xl p-6 border border-white/10 premium-shadow">
                      <p className="text-on-surface-variant text-xs uppercase font-bold tracking-wider">Customer Contact</p>
                      <div className="flex items-center gap-4 mt-4">
                        <div className="w-12 h-12 rounded-full bg-secondary-container/20 flex items-center justify-center text-secondary">
                          <User className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-white font-bold">{selectedOrder?.customer?.name || "—"}</p>
                          <p className="text-on-surface-variant text-sm">{selectedOrder?.customer?.email || "—"}</p>
                        </div>
                      </div>
                      <div className="mt-6 space-y-3">
                        <button
                          className="w-full py-4 bg-primary text-on-primary-container rounded-full font-black flex items-center justify-center gap-2 shadow-lg hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                          disabled={!selectedOrder || isDelivering}
                          onClick={async () => {
                            if (!selectedOrder) return;
                            setIsDelivering(true);
                            const res = await markOrderDelivered(selectedOrder.id);
                            if (!res.success) {
                              setError(typeof res.error === "string" ? res.error : "Failed to mark delivered");
                              setIsDelivering(false);
                              return;
                            }
                            setSelectedOrder(null);
                            setError(null);
                            await refreshTerminal();
                            setIsDelivering(false);
                          }}
                        >
                          <CheckCircle2 className="h-5 w-5" />
                          {isDelivering ? "Saving…" : "Mark as Delivered"}
                        </button>
                        <p className="text-[10px] text-center text-on-surface-variant uppercase tracking-tighter">Writes an order event and updates status</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Scan History */}
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                  <History className="text-secondary h-6 w-6" />
                  Recent Today
                </h2>
                <div className="space-y-4">
                  {(recent || []).map((o, i) => {
                    const p = o?.products?.[0];
                    const Icon = p?.category?.toLowerCase().includes("tablet") ? Tablet : Smartphone;
                    const when = o?.updatedAt ? new Date(o.updatedAt).toLocaleTimeString() : "";
                    return (
                    <motion.div 
                      key={o.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="glass-card p-4 rounded-lg flex items-center justify-between group hover:bg-white/5 transition-all inner-glow"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-surface-container-highest flex items-center justify-center">
                          <Icon className="h-5 w-5 text-on-surface-variant" />
                        </div>
                        <div>
                          <p className="text-white font-semibold">{p?.name || "—"}</p>
                          <p className="text-on-surface-variant text-xs">Delivered to {o?.customer?.name || "—"} • {when}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 relative">
                        <span className="text-xs font-bold text-secondary bg-secondary/10 px-2 py-1 rounded">DELIVERED</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenu({ id: o.id, order: o });
                          }}
                          className="text-on-surface-variant hover:text-white transition-colors"
                          type="button"
                        >
                          <MoreVertical className="h-5 w-5" />
                        </button>
                        {menu?.id === o.id ? (
                          <div className="absolute right-0 top-10 w-56 bg-surface-container border border-white/10 rounded-xl overflow-hidden shadow-2xl z-20">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenu(null);
                                router.push(`/orders/receipt/${o.id}`);
                              }}
                              className="w-full px-4 py-3 text-left text-sm font-bold text-white hover:bg-white/5 transition-all"
                              type="button"
                            >
                              View Receipt
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const text = String(o.paymentId || o.id);
                                navigator.clipboard.writeText(text).catch(() => {});
                                setMenu(null);
                              }}
                              className="w-full px-4 py-3 text-left text-sm font-bold text-white hover:bg-white/5 transition-all"
                              type="button"
                            >
                              Copy Ref
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </motion.div>
                  )})}
                  {!recent.length && !isLoading && (
                    <div className="glass-card p-4 rounded-lg inner-glow">
                      <p className="text-on-surface-variant text-sm font-medium">No deliveries recorded today.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Sidebar: Waiting for Pickup */}
            <div className="lg:col-span-1">
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-surface-container rounded-xl p-6 h-fit border border-white/5 sticky top-24 inner-glow"
              >
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-lg font-bold text-white">Waiting for Pickup</h2>
                  <span className="text-primary text-xs font-bold bg-primary/10 px-2 py-0.5 rounded">{queueCount} orders</span>
                </div>
                <div className="space-y-6">
                  {(queue || []).map((o) => {
                    const p = o?.products?.[0];
                    const when = o?.createdAt ? new Date(o.createdAt).toLocaleString() : "";
                    return (
                    <button
                      type="button"
                      key={o.id}
                      onClick={() => setSelectedOrder(o)}
                      className="w-full text-left relative pl-4 border-l-2 border-white/10 hover:border-primary transition-colors cursor-pointer group"
                    >
                      <div className="absolute -left-[5px] top-0 w-2 h-2 rounded-full bg-white/20 group-hover:bg-primary transition-colors" />
                      <p className="text-white font-bold group-hover:text-primary transition-colors">{o?.customer?.name || "—"}</p>
                      <p className="text-on-surface-variant text-xs mt-1">Order #{String(o.id).slice(0, 8).toUpperCase()} • {p?.name || "—"}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] font-bold text-primary border border-primary/20 px-2 py-0.5 rounded uppercase">Pre-Paid</span>
                        <span className="text-[10px] text-on-surface-variant flex items-center gap-1">
                          <Clock className="h-2 w-2" />
                          {when}
                        </span>
                      </div>
                    </button>
                  )})}
                  {!queue.length && !isLoading && (
                    <div className="glass-card p-4 rounded-lg inner-glow">
                      <p className="text-on-surface-variant text-sm font-medium">No orders waiting for pickup.</p>
                    </div>
                  )}
                </div>
                {error && (
                  <div className="mt-6 bg-error/10 border border-error/20 rounded-xl p-4">
                    <p className="text-xs font-bold text-error">{error}</p>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
          )}
        </div>
      </main>

      <AnimatePresence>
        {isScanOpen && (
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
                onClick={() => setIsScanOpen(false)}
                className="absolute top-6 right-6 text-on-surface-variant hover:text-white transition-colors"
                type="button"
              >
                <X className="h-6 w-6" />
              </button>

              <h2 className="text-2xl font-black text-white mb-2">Lookup Order</h2>
              <p className="text-on-surface-variant text-sm mb-8">Enter Order ID, Paystack reference, or device identifier.</p>

              <div className="space-y-5">
                <input
                  value={scanQuery}
                  onChange={(e) => setScanQuery(e.target.value)}
                  className="w-full bg-surface-container-high border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Order ID / Reference / Identifier"
                  type="text"
                />

                <button
                  onClick={async () => {
                    setError(null);
                    const res = await lookupOrderForFulfillment({ query: scanQuery });
                    if (!res.success) {
                      setError(typeof res.error === "string" ? res.error : "Lookup failed");
                      return;
                    }
                    setSelectedOrder(res.data);
                    setIsScanOpen(false);
                    setScanQuery("");
                  }}
                  className="w-full py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:shadow-[0_0_40px_rgba(143,245,255,0.35)] hover:scale-[1.01] active:scale-[0.99] transition-all"
                  type="button"
                >
                  Load Order
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
