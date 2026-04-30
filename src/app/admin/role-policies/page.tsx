"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Save, ShieldCheck } from "lucide-react";
import { ACCESS_CATALOG, defaultPolicyForRole } from "@/lib/accessCatalog";
import { getRolePolicies, upsertRolePolicy } from "@/app/actions/staff";
import { Role } from "@prisma/client";

type RoleKey = Role;

const ROLES: RoleKey[] = ["MANAGER", "AGENT", "SALES_BOY", "RIDER", "CUSTOMER"];

function uniq<T>(arr: T[]) {
  return Array.from(new Set(arr));
}

export default function RolePoliciesPage() {
  const { isSidebarMinimized } = useConfig();
  const [activeRole, setActiveRole] = useState<RoleKey>("MANAGER");
  const [enabledKeys, setEnabledKeys] = useState<Record<RoleKey, Set<string>>>({
    MANAGER: new Set(),
    AGENT: new Set(),
    SALES_BOY: new Set(),
    RIDER: new Set(),
    CUSTOMER: new Set(),
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);

  const catalog = useMemo(() => ACCESS_CATALOG.filter((x) => x.navHref), []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoading(true);
      setErrorText(null);
      const res = await getRolePolicies();
      if (!mounted) return;
      if (!res.success) {
        setErrorText(typeof res.error === "string" ? res.error : "Failed to load policies");
        setIsLoading(false);
        return;
      }

      const map: Record<RoleKey, Set<string>> = {
        MANAGER: new Set(),
        AGENT: new Set(),
        SALES_BOY: new Set(),
        RIDER: new Set(),
        CUSTOMER: new Set(),
      };

      for (const role of ROLES) {
        const defaults = defaultPolicyForRole(role);
        const defaultKeys = catalog.filter((c) => defaults.allowedNavHrefs.includes(c.navHref!)).map((c) => c.key);
        map[role] = new Set(defaultKeys);
      }

      for (const row of (res.data as any[]) || []) {
        const role = row.role as RoleKey;
        const allowedNav = Array.isArray(row.allowedNavHrefs) ? row.allowedNavHrefs.map(String) : [];
        const keys = catalog.filter((c) => allowedNav.includes(c.navHref!)).map((c) => c.key);
        map[role] = new Set(keys);
      }

      setEnabledKeys(map);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [catalog]);

  const currentSet = enabledKeys[activeRole] || new Set<string>();

  const grouped = useMemo(() => {
    const groupFor = (href: string) => {
      if (href.startsWith("/admin")) return "System";
      if (href.startsWith("/reports")) return "Reports";
      if (href.startsWith("/agent")) return "Operations";
      if (href.startsWith("/inventory") || href.startsWith("/batches") || href.startsWith("/logistics")) return "Operations";
      return "Customer";
    };
    const out: Record<string, typeof catalog> = {};
    for (const item of catalog) {
      const g = groupFor(item.navHref!);
      if (!out[g]) out[g] = [];
      out[g].push(item);
    }
    return out;
  }, [catalog]);

  const toggleKey = (role: RoleKey, key: string) => {
    setEnabledKeys((prev) => {
      const next = { ...prev };
      const set = new Set(next[role] || []);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      next[role] = set;
      return next;
    });
  };

  const applyAll = (role: RoleKey, on: boolean) => {
    setEnabledKeys((prev) => {
      const next = { ...prev };
      next[role] = new Set(on ? catalog.map((c) => c.key) : []);
      return next;
    });
  };

  const resetDefaults = (role: RoleKey) => {
    const defaults = defaultPolicyForRole(role);
    const defaultKeys = catalog.filter((c) => defaults.allowedNavHrefs.includes(c.navHref!)).map((c) => c.key);
    setEnabledKeys((prev) => ({ ...prev, [role]: new Set(defaultKeys) }));
  };

  const saveRole = async () => {
    setIsSaving(true);
    setErrorText(null);
    setStatusText(null);

    const keys = Array.from(currentSet);
    const selected = ACCESS_CATALOG.filter((x) => keys.includes(x.key));
    const allowedPrefixes = uniq(selected.flatMap((x) => x.prefixes));
    const allowedNavHrefs = uniq(selected.map((x) => x.navHref).filter(Boolean) as string[]);

    const r = await upsertRolePolicy({ role: activeRole, allowedPrefixes, allowedNavHrefs } as any);
    if (!r.success) {
      setErrorText(typeof r.error === "string" ? r.error : "Failed to save");
      setIsSaving(false);
      return;
    }
    setStatusText("Saved. Users may need to log out/in for policy changes to apply.");
    setIsSaving(false);
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar isMinimized={isSidebarMinimized} />

      <main className={`${isSidebarMinimized ? "lg:pl-28" : "lg:pl-72"} pt-24 pb-20 px-6 md:px-10 max-w-[1800px] mx-auto transition-all duration-500`}>
        <div className="space-y-8">
          <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div className="space-y-2">
              <span className="text-primary text-[10px] font-black tracking-[0.3em] uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" />
                Manager Only
              </span>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">Roles & Permissions</h1>
              <p className="text-on-surface-variant text-lg font-light">Toggle what each role can access across the system.</p>
            </div>
            <button
              onClick={saveRole}
              disabled={isSaving || isLoading}
              className="px-6 py-3 bg-primary text-on-primary rounded-full font-black uppercase tracking-widest text-xs hover:brightness-110 active:scale-95 transition-all disabled:opacity-60 inline-flex items-center gap-2"
              type="button"
            >
              <Save className="h-4 w-4" />
              {isSaving ? "Saving…" : "Save"}
            </button>
          </header>

          {errorText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
              <AlertCircle className="h-5 w-5 text-error mt-0.5" />
              <p className="text-sm text-error font-semibold">{errorText}</p>
            </div>
          ) : null}
          {statusText ? (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
              <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
              <p className="text-sm text-primary font-semibold">{statusText}</p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <aside className="lg:col-span-3 glass-card rounded-xl p-5 shadow-premium inner-glow h-fit sticky top-28">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-3 px-2">Roles</p>
              <div className="space-y-2">
                {ROLES.map((r) => {
                  const active = r === activeRole;
                  return (
                    <button
                      key={r}
                      onClick={() => setActiveRole(r)}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition-all ${
                        active ? "bg-primary/10 border-primary/30 text-primary" : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                      }`}
                      type="button"
                    >
                      <div className="text-xs font-black uppercase tracking-widest">{r}</div>
                      <div className="text-[10px] font-bold text-on-surface-variant mt-1">{(enabledKeys[r]?.size || 0).toLocaleString()} modules</div>
                    </button>
                  );
                })}
              </div>
            </aside>

            <section className="lg:col-span-9 glass-card rounded-xl p-8 shadow-premium inner-glow space-y-6 border border-white/5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Editing</p>
                  <p className="text-xl font-black text-white">{activeRole}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => applyAll(activeRole, true)}
                    className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all"
                    type="button"
                  >
                    Enable All
                  </button>
                  <button
                    onClick={() => applyAll(activeRole, false)}
                    className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all"
                    type="button"
                  >
                    Disable All
                  </button>
                  <button
                    onClick={() => resetDefaults(activeRole)}
                    className="px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-black uppercase tracking-widest hover:bg-primary/20 transition-all"
                    type="button"
                  >
                    Reset Defaults
                  </button>
                </div>
              </div>

              {isLoading ? (
                <div className="p-6 rounded-2xl bg-white/5 border border-white/10">
                  <p className="text-on-surface-variant font-bold">Loading…</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {Object.entries(grouped).map(([group, items]) => (
                    <div key={group} className="space-y-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">{group}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {items.map((it) => {
                          const on = currentSet.has(it.key);
                          return (
                            <button
                              key={it.key}
                              onClick={() => toggleKey(activeRole, it.key)}
                              className={`p-4 rounded-2xl border text-left transition-all ${
                                on ? "bg-primary/10 border-primary/25" : "bg-white/5 border-white/10 hover:bg-white/10"
                              }`}
                              type="button"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className={`text-sm font-black truncate ${on ? "text-primary" : "text-white"}`}>{it.label}</p>
                                  <p className="text-[11px] text-on-surface-variant font-bold truncate">{it.navHref}</p>
                                </div>
                                <div className={`w-12 h-7 rounded-full p-1 transition-all ${on ? "bg-primary" : "bg-white/10"}`}>
                                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${on ? "translate-x-5" : "translate-x-0"}`} />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

