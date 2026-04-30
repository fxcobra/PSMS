"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion } from "framer-motion";
import { 
  ArrowRight, 
  Smartphone, 
  Clock,
  ChevronRight, 
  Truck,
  Search,
  Filter
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { getMyOrders } from "@/app/actions/orders";
import { OrderStatus } from "@prisma/client";

type UiOrder = {
  id: string;
  name: string;
  status: OrderStatus;
  eta: string;
  image: string;
  createdAt: string;
  totalAmount: number;
  paymentId?: string | null;
};

function etaLabelForOrder(input: { status: OrderStatus; deliveryTimeframe?: string | null }) {
  if (input.status === OrderStatus.DELIVERED) return "Delivered";
  if (input.status === OrderStatus.CANCELLED) return "Cancelled";
  if (input.deliveryTimeframe) return input.deliveryTimeframe;
  if (input.status === OrderStatus.DISPATCHED) return "In Transit";
  if (input.status === OrderStatus.PAID) return "Preparing";
  return "Processing";
}

export default function MyOrders() {
  const { systemName, isSidebarMinimized } = useConfig();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [orders, setOrders] = useState<UiOrder[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<OrderStatus | "ALL">("ALL");

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user?.id) {
      router.push("/auth/login");
      return;
    }

    let mounted = true;
    setIsLoading(true);
    (async () => {
      const r = await getMyOrders();
      if (!mounted) return;
      if (!r.success) {
        setOrders([]);
        setIsLoading(false);
        return;
      }

      const mapped = r.data.map((o) => ({
        id: o.id,
        name: o.products[0]?.name || o.items?.[0]?.product?.name || "Order",
        status: o.status,
        eta: etaLabelForOrder({ status: o.status, deliveryTimeframe: o.deliveryTimeframe }),
        image: o.products[0]?.image || "",
        createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : new Date().toISOString(),
        totalAmount: Number(o.totalAmount || 0),
        paymentId: o.paymentId || null,
      }));

      setOrders(mapped);
      setIsLoading(false);
    })();

    return () => {
      mounted = false;
    };
  }, [session?.user?.id, status, router]);

  const statusBadge = (s: OrderStatus) => {
    if (s === "DELIVERED") return "text-secondary bg-secondary/10 border-secondary/20";
    if (s === "PAID") return "text-primary bg-primary/10 border-primary/20";
    if (s === "DISPATCHED") return "text-white bg-white/5 border-white/10";
    if (s === "CANCELLED") return "text-error bg-error/10 border-error/20";
    return "text-on-surface-variant bg-white/5 border-white/10";
  };

  const visible = useMemo(() => {
    const query = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== "ALL" && o.status !== filter) return false;
      if (!query) return true;
      return `${o.id} ${o.name} ${o.paymentId || ""}`.toLowerCase().includes(query);
    });
  }, [orders, q, filter]);

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main
        className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-12 max-w-[1800px] mx-auto min-h-screen relative transition-all duration-500`}
      >
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.08)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.08)_0px,_transparent_50%)]" />
        </div>

        <div className="relative z-10">
          {/* Header Section */}
          <header className="mb-16">
            <motion.h1 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-5xl md:text-6xl font-bold tracking-tight mb-4 bg-gradient-to-r from-on-surface to-on-surface-variant bg-clip-text text-transparent"
            >
              My Orders
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-on-surface-variant text-lg max-w-2xl leading-relaxed"
            >
              View your orders, open receipts, and track delivery status.
            </motion.p>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Orders Grid */}
            <div className="lg:col-span-8 space-y-8">
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-surface-container p-4 rounded-2xl border border-white/5">
                <div className="relative flex-1 w-full max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-on-surface-variant" />
                  <input
                    type="text"
                    placeholder="Search by ID, name, payment ref…"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    className="w-full bg-surface-container-high text-white placeholder-on-surface-variant rounded-xl pl-12 pr-4 py-3 border border-white/10 focus:border-primary focus:outline-none transition-colors"
                  />
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                  <div className="flex items-center gap-2 bg-surface-container-high rounded-xl px-4 border border-white/10">
                    <Filter className="h-4 w-4 text-on-surface-variant" />
                    <select
                      value={filter}
                      onChange={(e) => setFilter(e.target.value as any)}
                      className="bg-transparent text-white py-3 outline-none appearance-none cursor-pointer min-w-[140px]"
                    >
                      <option value="ALL" className="bg-surface">All Statuses</option>
                      {Object.values(OrderStatus).map((st) => (
                        <option key={st} value={st} className="bg-surface">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {isLoading && (
                <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow">
                  <p className="text-on-surface-variant font-bold">Loading orders...</p>
                </div>
              )}
              {!isLoading && visible.length === 0 ? (
                <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow">
                  <p className="text-on-surface-variant font-bold">No orders found.</p>
                </div>
              ) : null}
              {visible.map((order, i) => (
                <motion.div 
                  key={order.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="glass-card rounded-xl p-8 border border-white/5 relative overflow-hidden group hover:bg-surface-container-high transition-all duration-500 inner-glow"
                >
                  <div className="flex flex-col md:flex-row justify-between gap-6 relative z-10">
                    <div className="flex gap-6">
                      <div className="w-24 h-24 rounded-lg bg-surface-container-highest flex items-center justify-center overflow-hidden border border-white/5">
                        {order.image ? (
                          <img className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" src={order.image} alt={order.name} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                            <Smartphone className="h-10 w-10" />
                          </div>
                        )}
                      </div>
                      <div>
                        <span className={`text-[0.7rem] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-2 inline-block border ${statusBadge(order.status)}`}>
                          {order.status}
                        </span>
                        <h3 className="text-xl font-semibold text-white">{order.name}</h3>
                        <p className="text-on-surface-variant text-sm mt-1 font-mono">Order #{order.id}</p>
                        <p className="text-on-surface-variant text-xs mt-2 font-bold">₵ {Number(order.totalAmount || 0).toLocaleString()} • {new Date(order.createdAt).toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="flex flex-col justify-between items-end gap-4">
                      <div className="text-right">
                        <p className="text-xs text-on-surface-variant uppercase tracking-widest font-bold">Estimated Delivery</p>
                        <p className="text-white font-medium">{order.eta}</p>
                      </div>
                      <Link href={`/orders/track/${order.id}`} className="flex items-center gap-2 text-primary font-bold text-sm group/link">
                        Track Package
                        <ArrowRight className="h-4 w-4 group-hover/link:translate-x-1 transition-transform" />
                      </Link>
                    </div>
                  </div>
                  <div className="mt-8 pt-8 border-t border-white/5 flex flex-wrap gap-4">
                    <Link href={`/orders/track/${order.id}`} className="px-6 py-2 rounded-full text-xs font-bold uppercase tracking-widest bg-surface-container-highest text-white hover:bg-outline-variant transition-colors border border-white/5">
                      Track
                    </Link>
                    <Link href={`/orders/receipt/${order.id}`} className="px-6 py-2 rounded-full text-xs font-bold uppercase tracking-widest border border-outline-variant text-on-surface-variant hover:text-white transition-colors">
                      Receipt
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Support Sidebar */}
            <div className="lg:col-span-4 space-y-8">
              {/* Quick Help List */}
              <div className="glass-card rounded-xl p-8 border border-white/5 inner-glow">
                <h3 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-6">Help & Support</h3>
                <ul className="space-y-6">
                  {[
                    { label: "Shipping Policy", icon: Truck },
                    { label: "Returns & Refunds", icon: Clock },
                    { label: "Warranty Claims", icon: ChevronRight }
                  ].map((item) => (
                    <li key={item.label}>
                      <a className="flex items-center justify-between group cursor-pointer" href="#">
                        <div className="flex items-center gap-4">
                          <item.icon className="h-5 w-5 text-on-surface-variant group-hover:text-primary transition-colors" />
                          <span className="text-sm font-medium text-on-surface-variant group-hover:text-white transition-colors">{item.label}</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-on-surface-variant group-hover:text-white transition-colors" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
