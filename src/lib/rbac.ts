export type AppRole = "MANAGER" | "AGENT" | "RIDER" | "SALES_BOY" | "CUSTOMER";

export function isAppRole(v: unknown): v is AppRole {
  return v === "MANAGER" || v === "AGENT" || v === "RIDER" || v === "SALES_BOY" || v === "CUSTOMER";
}

const managerOnlyPrefixes = ["/admin", "/settings", "/reports"];

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function canAccessPath(role: AppRole, pathname: string) {
  if (role === "MANAGER") return true;

  if (startsWithAny(pathname, managerOnlyPrefixes) && !startsWithAny(pathname, ["/admin/ghana"])) return false;

  if (role === "CUSTOMER") {
    if (startsWithAny(pathname, ["/storefront", "/products", "/checkout", "/orders", "/profile"])) return true;
    return false;
  }

  if (role === "AGENT") {
    if (startsWithAny(pathname, ["/dashboard", "/search", "/orders", "/notifications", "/agent", "/logistics/rma", "/admin/ghana"])) return true;
    if (startsWithAny(pathname, ["/logistics/delivery", "/logistics/rider", "/admin/staff"])) return false;
    return startsWithAny(pathname, ["/logistics"]);
  }

  if (role === "SALES_BOY") {
    if (startsWithAny(pathname, ["/agent/pos", "/search", "/orders", "/notifications", "/storefront", "/products", "/profile"])) return true;
    return false;
  }

  if (role === "RIDER") {
    if (startsWithAny(pathname, ["/logistics/rider", "/orders/track", "/notifications", "/storefront", "/orders", "/profile"])) return true;
    return false;
  }

  return false;
}
