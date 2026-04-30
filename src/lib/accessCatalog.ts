export type AccessCatalogItem = {
  key: string;
  label: string;
  navHref?: string;
  prefixes: string[];
};

export const ACCESS_CATALOG: AccessCatalogItem[] = [
  { key: "storefront", label: "Storefront", navHref: "/storefront", prefixes: ["/storefront", "/products"] },
  { key: "my_orders", label: "My Orders", navHref: "/orders", prefixes: ["/orders"] },
  { key: "notifications", label: "Notifications", navHref: "/notifications", prefixes: ["/notifications"] },
  { key: "profile", label: "Profile", navHref: "/profile", prefixes: ["/profile"] },
  { key: "search", label: "Search", navHref: "/search", prefixes: ["/search"] },
  { key: "dashboard", label: "Dashboard", navHref: "/dashboard", prefixes: ["/dashboard"] },
  { key: "pos", label: "POS", navHref: "/agent/pos", prefixes: ["/agent/pos"] },
  { key: "fulfillment", label: "Fulfillment", navHref: "/agent/fulfillment", prefixes: ["/agent/fulfillment"] },
  { key: "shop_stock", label: "Shop Stock", navHref: "/agent/inventory", prefixes: ["/agent/inventory"] },
  { key: "agent_batches", label: "Batches", navHref: "/agent/batches", prefixes: ["/agent/batches"] },
  { key: "receive_batches", label: "Receive Batches", navHref: "/admin/ghana", prefixes: ["/admin/ghana"] },
  { key: "rma", label: "Returns", navHref: "/logistics/rma", prefixes: ["/logistics/rma"] },
  { key: "inventory", label: "Inventory (China)", navHref: "/inventory/inflow", prefixes: ["/inventory"] },
  { key: "batches", label: "Batches", navHref: "/batches", prefixes: ["/batches"] },
  { key: "delivery_prices", label: "Delivery Prices", navHref: "/logistics/delivery", prefixes: ["/logistics/delivery"] },
  { key: "rider_portal", label: "Rider Portal", navHref: "/logistics/rider", prefixes: ["/logistics/rider", "/orders/track"] },
  { key: "financials", label: "Financials", navHref: "/reports/financial", prefixes: ["/reports/financial"] },
  { key: "inventory_report", label: "Inventory", navHref: "/reports/inventory", prefixes: ["/reports/inventory"] },
  { key: "batches_report", label: "Batches", navHref: "/reports/batches", prefixes: ["/reports/batches"] },
  { key: "orders_report", label: "Orders", navHref: "/reports/orders", prefixes: ["/reports/orders"] },
  { key: "admin_preorders", label: "Preorders", navHref: "/admin/preorders", prefixes: ["/admin/preorders"] },
  { key: "insights", label: "Insights", navHref: "/reports/analytics", prefixes: ["/reports/analytics"] },
  { key: "staff", label: "Staff", navHref: "/admin/staff", prefixes: ["/admin/staff"] },
  { key: "customers", label: "Customers", navHref: "/admin/customers", prefixes: ["/admin/customers"] },
  { key: "role_policies", label: "Permissions", navHref: "/admin/role-policies", prefixes: ["/admin/role-policies"] },
  { key: "preorder_showcase", label: "Preorder Showcase", navHref: "/admin/preorder-showcase", prefixes: ["/admin/preorder-showcase"] },
  { key: "settings", label: "Settings", navHref: "/settings", prefixes: ["/settings"] },
];

export function defaultPolicyForRole(role: string) {
  const allow = (keys: string[]) => {
    const selected = ACCESS_CATALOG.filter((x) => keys.includes(x.key));
    return {
      allowedPrefixes: Array.from(new Set(selected.flatMap((x) => x.prefixes))),
      allowedNavHrefs: Array.from(new Set(selected.map((x) => x.navHref).filter(Boolean))) as string[],
    };
  };

  if (role === "MANAGER") return allow(ACCESS_CATALOG.map((x) => x.key));
  if (role === "AGENT") return allow(["dashboard", "pos", "fulfillment", "shop_stock", "agent_batches", "search", "receive_batches", "rma", "notifications", "storefront", "my_orders", "profile"]);
  if (role === "SALES_BOY") return allow(["pos", "search", "notifications", "storefront", "my_orders", "profile"]);
  if (role === "RIDER") return allow(["rider_portal", "notifications", "storefront", "my_orders", "profile"]);
  return allow(["storefront", "my_orders", "notifications", "profile"]);
}

