"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import Link from "next/link";
import { BarChart3, CircleDollarSign, Layers, Package, ShoppingBag } from "lucide-react";

export default function ReportsHome() {
  const { isSidebarMinimized } = useConfig();

  const cards = [
    { label: "Financials", href: "/reports/financial", icon: CircleDollarSign, desc: "Revenue, COGS estimate, shipping, margin." },
    { label: "Inventory", href: "/reports/inventory", icon: Package, desc: "Stock counts and value by status." },
    { label: "Batches", href: "/reports/batches", icon: Layers, desc: "Shipping cost and batch movement." },
    { label: "Orders", href: "/reports/orders", icon: ShoppingBag, desc: "Orders by status and delivery type." },
    { label: "Insights", href: "/reports/analytics", icon: BarChart3, desc: "Trends and historical analytics." },
  ];

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-12 px-6 lg:pr-8 transition-all duration-500`}>
        <div className="max-w-[1600px] mx-auto space-y-8">
          <header className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-4xl font-black text-white tracking-tight">Reports</h1>
              <p className="text-on-surface-variant mt-2 text-lg font-light">Clear reporting pages for each major module.</p>
            </div>
          </header>

          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cards.map((c) => {
              const Icon = c.icon as any;
              return (
                <Link
                  key={c.href}
                  href={c.href}
                  className="glass-card rounded-2xl border border-white/5 p-6 hover:bg-white/5 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-white font-black">{c.label}</p>
                      <p className="text-xs text-on-surface-variant font-semibold">{c.desc}</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </section>
        </div>
      </main>
    </div>
  );
}

