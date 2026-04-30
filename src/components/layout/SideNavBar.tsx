"use client";

import Link from "next/link";
import { 
  LayoutDashboard, 
  Package, 
  Layers, 
  CircleDollarSign, 
  Settings, 
  Search, 
  BarChart3, 
  ShieldCheck, 
  Truck, 
  UserCircle,
  ShoppingBag,
  Bell,
  RefreshCcw,
  Users,
  MessageSquare
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { AppRole, isAppRole } from "@/lib/rbac";

type NavItem = { label: string; icon: any; href: string; roles?: AppRole[] };
type NavSection = { title: string; items: NavItem[] };

const navSections: NavSection[] = [
  {
    title: "Management",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard", roles: ["MANAGER", "AGENT", "RIDER"] },
      { label: "POS", icon: ShoppingBag, href: "/agent/pos", roles: ["MANAGER", "AGENT"] },
      { label: "Shop Stock", icon: Package, href: "/agent/inventory", roles: ["MANAGER", "AGENT"] },
      { label: "Search", icon: Search, href: "/search", roles: ["MANAGER", "AGENT"] },
      { label: "Fulfillment", icon: Layers, href: "/agent/fulfillment", roles: ["MANAGER", "AGENT"] },
      { label: "Inventory", icon: Package, href: "/inventory/inflow", roles: ["MANAGER"] },
      { label: "Batches", icon: Layers, href: "/batches", roles: ["MANAGER"] },
      { label: "Batches", icon: Layers, href: "/agent/batches", roles: ["AGENT"] },
    ]
  },
  {
    title: "Logistics",
    items: [
      { label: "Receive Batches", icon: Truck, href: "/admin/ghana", roles: ["MANAGER", "AGENT"] },
      { label: "Delivery Prices", icon: CircleDollarSign, href: "/logistics/delivery", roles: ["MANAGER"] },
      { label: "Rider Portal", icon: Truck, href: "/logistics/rider", roles: ["MANAGER", "RIDER"] },
      { label: "Returns", icon: RefreshCcw, href: "/logistics/rma", roles: ["MANAGER", "AGENT"] },
    ]
  },
  {
    title: "Reports",
    items: [
      { label: "Overview", icon: BarChart3, href: "/reports", roles: ["MANAGER"] },
      { label: "Financials", icon: CircleDollarSign, href: "/reports/financial", roles: ["MANAGER"] },
      { label: "Inventory", icon: Package, href: "/reports/inventory", roles: ["MANAGER"] },
      { label: "Batches", icon: Layers, href: "/reports/batches", roles: ["MANAGER"] },
      { label: "Orders", icon: ShoppingBag, href: "/reports/orders", roles: ["MANAGER"] },
      { label: "Preorders", icon: ShoppingBag, href: "/admin/preorders", roles: ["MANAGER"] },
      { label: "Insights", icon: BarChart3, href: "/reports/analytics", roles: ["MANAGER"] },
    ]
  },
  {
    title: "System",
    items: [
      { label: "Staff", icon: Users, href: "/admin/staff", roles: ["MANAGER"] },
      { label: "Customers", icon: Users, href: "/admin/customers", roles: ["MANAGER"] },
      { label: "Permissions", icon: ShieldCheck, href: "/admin/role-policies", roles: ["MANAGER"] },
      { label: "Preorder Showcase", icon: MessageSquare, href: "/admin/preorder-showcase", roles: ["MANAGER"] },
      { label: "Settings", icon: Settings, href: "/settings", roles: ["MANAGER"] },
      { label: "Notifications", icon: Bell, href: "/notifications", roles: ["MANAGER", "AGENT", "RIDER", "CUSTOMER"] },
    ]
  },
  {
    title: "Customer View",
    items: [
      { label: "Storefront", icon: ShoppingBag, href: "/storefront", roles: ["MANAGER", "AGENT", "RIDER", "CUSTOMER"] },
      { label: "My Orders", icon: Layers, href: "/orders", roles: ["MANAGER", "AGENT", "RIDER", "CUSTOMER"] },
    ]
  }
];

export default function SideNavBar({ isMobile, isMinimized }: { isMobile?: boolean, isMinimized?: boolean }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const roleRaw = (session?.user as any)?.role;
  const role: AppRole = isAppRole(roleRaw) ? (roleRaw as AppRole) : "CUSTOMER";
  const isAuthed = Boolean((session?.user as any)?.id);
  const policyNav = Array.isArray((session?.user as any)?.policy?.allowedNavHrefs)
    ? ((session?.user as any).policy.allowedNavHrefs as any[]).map((x) => String(x))
    : [];

  const visibleSections = (isAuthed
    ? navSections
    : navSections
        .filter((s) => s.title === "Customer View")
        .map((s) => ({ ...s, items: s.items.filter((it) => it.href === "/storefront") })))
    .map((s) => ({
      ...s,
      items: s.items.filter((it) => {
        if (it.roles && !it.roles.includes(role)) return false;
        if (!policyNav.length) return true;
        if (policyNav.includes(it.href)) return true;
        return policyNav.some((h) => it.href === h || it.href.startsWith(h + "/"));
      }),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <nav className={`${
      isMobile 
        ? `flex flex-col gap-6 ${isMinimized ? "items-center" : ""}` 
        : `fixed left-4 top-24 bottom-4 rounded-[3rem] border border-outline-variant/30 bg-surface-container/80 backdrop-blur-3xl flex flex-col py-8 gap-6 hidden lg:flex premium-shadow overflow-y-auto scrollbar-hide transition-all duration-500 z-40 ${
            isMinimized ? "w-20 items-center px-2" : "w-64 px-4"
          }`
    }`}>
      {visibleSections.map((section) => (
        <div key={section.title} className={`${isMinimized ? "px-0" : "px-4"}`}>
          {!isMinimized && (
            <h2 className="px-4 text-primary font-black text-[10px] uppercase tracking-[0.2em] mb-4 opacity-60 truncate">
              {section.title}
            </h2>
          )}
          <div className="flex flex-col gap-1">
            {section.items.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  title={isMinimized ? item.label : ""}
                  className={`flex items-center rounded-full transition-all duration-300 ${
                    isMinimized ? "justify-center w-12 h-12" : "gap-4 px-4 py-3"
                  } ${
                    isActive
                      ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_20px_rgba(0,240,255,0.1)]"
                      : "text-on-surface-variant hover:bg-surface-container-high/50 hover:text-on-surface"
                  }`}
                >
                  <item.icon className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : "text-on-surface-variant"}`} />
                  {!isMinimized && (
                    <span className="font-bold text-xs uppercase tracking-widest truncate">{item.label}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
      
      <div className={`mt-auto border-t border-outline-variant/30 ${isMinimized ? "px-2 pt-6" : "px-6 pt-6"}`}>
        <Link href={isAuthed ? "/profile" : "/auth/login"} className={`bg-surface-container-high hover:bg-surface-bright transition-all rounded-2xl flex items-center group ${
          isMinimized ? "p-2 justify-center" : "p-4 gap-3"
        }`}>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary p-[1px] shrink-0">
            <div className="w-full h-full rounded-full bg-surface overflow-hidden flex items-center justify-center">
              <UserCircle className="h-6 w-6 text-on-surface" />
            </div>
          </div>
          {!isMinimized && (
            <div className="truncate">
              <p className="text-xs font-bold text-on-surface group-hover:text-primary transition-colors truncate">{isAuthed ? String((session?.user as any)?.name || "User") : "Guest"}</p>
              <p className="text-[10px] text-on-surface-variant uppercase font-black tracking-tighter truncate">{isAuthed ? role : "LOGIN"}</p>
            </div>
          )}
        </Link>
      </div>
    </nav>
  );
}
