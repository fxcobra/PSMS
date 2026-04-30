"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import SideNavBar from "@/components/layout/SideNavBar";
import { useConfig } from "@/context/ConfigContext";
import { motion, AnimatePresence } from "framer-motion";
import { Settings, Shield, Globe, Bell, Palette, Plus, Pencil, Trash2, CheckCircle2, AlertCircle, X, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { createWarehouse, deleteWarehouse, listWarehouses, updateWarehouse } from "@/app/actions/warehouse";
import { checkSmsBalance, getSmsConfig, listSmsTemplates, sendTestSms, upsertSmsConfig, upsertSmsTemplate } from "@/app/actions/sms";
import { SmsProvider } from "@prisma/client";
import { StorefrontOrderMode } from "@prisma/client";
import { upsertConditionGrades, upsertStorefrontConfig } from "@/app/actions/appConfig";
import { CONDITION_GRADES } from "@/lib/grades";

export default function SettingsPage() {
  const { systemName, setSystemName, storefrontFooterText, setStorefrontFooterText, storefrontSocials, setStorefrontSocials } = useConfig();
  const [name, setName] = useState(systemName);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [whName, setWhName] = useState("");
  const [isSavingWarehouse, setIsSavingWarehouse] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string; isActive: boolean } | null>(null);
  const [editName, setEditName] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [smsConfig, setSmsConfig] = useState<any | null>(null);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsProvider, setSmsProvider] = useState<SmsProvider>(SmsProvider.SMS_NOTIFY_GHANA);
  const [smsSenderId, setSmsSenderId] = useState("");
  const [smsApiKey, setSmsApiKey] = useState("");
  const [smsStatusText, setSmsStatusText] = useState<string | null>(null);
  const [smsErrorText, setSmsErrorText] = useState<string | null>(null);
  const [smsTemplates, setSmsTemplates] = useState<Record<string, { key: string; isEnabled: boolean; body: string }>>({});
  const [testTo, setTestTo] = useState("");
  const [testMsg, setTestMsg] = useState("");
  const [balanceText, setBalanceText] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<"general" | "warehouses" | "sms" | "integrations" | "storefront">("general");
  const [footerText, setFooterText] = useState(storefrontFooterText);
  const [socialWebsite, setSocialWebsite] = useState(storefrontSocials.website || "");
  const [socialInstagram, setSocialInstagram] = useState(storefrontSocials.instagram || "");
  const [socialX, setSocialX] = useState(storefrontSocials.x || "");
  const [socialFacebook, setSocialFacebook] = useState(storefrontSocials.facebook || "");
  const [socialWhatsapp, setSocialWhatsapp] = useState(storefrontSocials.whatsapp || "");
  const [storefrontOrderMode, setStorefrontOrderMode] = useState<StorefrontOrderMode>(StorefrontOrderMode.ONLINE);
  const [callToOrderDetails, setCallToOrderDetails] = useState("");
  const [conditionGradesDraft, setConditionGradesDraft] = useState<string>(() => (CONDITION_GRADES as readonly string[]).join("\n"));

  const refreshWarehouses = async () => {
    const r = await listWarehouses({ includeInactive });
    if (!r.success) {
      setWarehouses([]);
      return;
    }
    setWarehouses((r.data as any) || []);
  };

  useEffect(() => {
    refreshWarehouses();
    (async () => {
      const cfg = await getSmsConfig();
      if (cfg.success) {
        setSmsConfig(cfg.data as any);
        setSmsEnabled(Boolean((cfg.data as any).isEnabled));
        setSmsProvider((cfg.data as any).provider as any);
        setSmsSenderId(String((cfg.data as any).senderId || ""));
      }
      const t = await listSmsTemplates();
      if (t.success) {
        const map: any = {};
        for (const row of (t.data as any[]) || []) {
          map[row.key] = { key: row.key, isEnabled: Boolean(row.isEnabled), body: String(row.body || "") };
        }
        setSmsTemplates(map);
      }
    })();
  }, [includeInactive]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/public-config", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        const mode = json?.data?.storefront?.storefrontOrderMode as StorefrontOrderMode | undefined;
        const details = String(json?.data?.storefront?.callToOrderDetails || "");
        const gradesIn = json?.data?.storefront?.conditionGrades;
        if (!active) return;
        if (mode === StorefrontOrderMode.ONLINE || mode === StorefrontOrderMode.CALL || mode === StorefrontOrderMode.DISABLED) {
          setStorefrontOrderMode(mode);
        }
        setCallToOrderDetails(details);
        if (Array.isArray(gradesIn) && gradesIn.length) {
          const lines = (gradesIn as any[])
            .map((x) => String(x || "").trim())
            .filter(Boolean)
            .slice(0, 50);
          if (lines.length) setConditionGradesDraft(lines.join("\n"));
        }
      } catch {
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = () => {
    setSystemName(name);
    // In a real app, this would be an API call
    alert("System settings updated!");
  };

  return (
    <div className="min-h-screen bg-surface">
      <TopAppBar />
      <SideNavBar />
      
      <main className="lg:ml-72 pt-24 px-4 sm:px-6 lg:px-8 pb-12 relative z-10">
        <div className="max-w-[1800px] mx-auto">
          {/* Page Header */}
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-12"
          >
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-on-surface mb-2">System Settings</h1>
            <p className="text-on-surface-variant text-lg">Configure your core infrastructure and atmospheric integrations.</p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <aside className="lg:col-span-3 glass-card rounded-xl p-5 shadow-premium inner-glow h-fit sticky top-28">
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant mb-3 px-2">Modules</p>
              <div className="space-y-2">
                {[
                  { key: "general", label: "General", icon: Settings },
                  { key: "warehouses", label: "Warehouses", icon: Globe },
                  { key: "sms", label: "SMS", icon: Bell },
                  { key: "storefront", label: "Storefront", icon: ShoppingBag },
                  { key: "integrations", label: "Integrations", icon: Shield },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = activeModule === (m.key as any);
                  return (
                    <button
                      key={m.key}
                      onClick={() => setActiveModule(m.key as any)}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition-all flex items-center gap-3 ${
                        active ? "bg-primary/10 border-primary/30 text-primary" : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                      }`}
                      type="button"
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-xs font-black uppercase tracking-widest">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </aside>

            <section className="lg:col-span-9">
              {activeModule === "general" ? (
                <div className="glass-card rounded-xl p-8 shadow-premium inner-glow space-y-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-primary/20 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest">Manager Only</span>
                        <h2 className="text-2xl font-semibold text-white">General Configuration</h2>
                      </div>
                      <p className="text-on-surface-variant text-sm">System-wide parameters for your global operations.</p>
                    </div>
                    <Settings className="text-primary h-8 w-8" />
                  </div>

                  <div className="space-y-6 bg-surface-container-lowest/50 p-6 rounded-lg border border-white/5">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">System Branding Name</label>
                      <div className="relative group">
                        <input
                          className="w-full bg-surface-container-low border-0 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Enter system name..."
                        />
                        <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none opacity-50">
                          <Palette className="h-4 w-4" />
                        </div>
                      </div>
                      <p className="text-[10px] text-on-surface-variant mt-1 italic">This name will appear in the TopAppBar and all customer-facing touchpoints.</p>
                    </div>

                    <div className="pt-4 border-t border-white/5">
                      <button
                        onClick={handleSave}
                        className="w-full bg-primary text-on-primary font-bold py-3 px-4 rounded-full flex items-center justify-center gap-2 scale-95 hover:scale-100 active:scale-95 transition-all shadow-lg shadow-primary/20"
                      >
                        Deploy Branding Changes
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {activeModule === "warehouses" ? (
                <div className="glass-card rounded-xl p-8 shadow-premium inner-glow space-y-6">
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-primary/20 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest">Manager Only</span>
                        <h3 className="text-xl font-semibold text-white">Warehouses</h3>
                      </div>
                      <p className="text-on-surface-variant text-sm">These options appear as warehouse/location selects in inventory workflows.</p>
                    </div>
                  </div>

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

                  <div className="flex flex-col md:flex-row gap-3">
                    <input
                      value={whName}
                      onChange={(e) => setWhName(e.target.value)}
                      className="flex-1 bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                      placeholder="Add warehouse (e.g. China Warehouse / Kumasi Hub)"
                      type="text"
                    />
                    <button
                      onClick={async () => {
                        setIsSavingWarehouse(true);
                        setErrorText(null);
                        setStatusText(null);
                        const r = await createWarehouse({ name: whName.trim(), isActive: true });
                        if (!r.success) {
                          setErrorText(typeof r.error === "string" ? r.error : "Failed to add warehouse");
                          setIsSavingWarehouse(false);
                          return;
                        }
                        setWhName("");
                        setStatusText("Warehouse added");
                        await refreshWarehouses();
                        setIsSavingWarehouse(false);
                      }}
                      disabled={isSavingWarehouse || !whName.trim()}
                      className="px-6 py-3 bg-primary text-on-primary rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                      type="button"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Show inactive</span>
                    <button
                      onClick={() => setIncludeInactive((v) => !v)}
                      className={`w-12 h-7 rounded-full p-1 transition-all ${includeInactive ? "bg-primary" : "bg-white/10"}`}
                      type="button"
                    >
                      <div className={`w-5 h-5 bg-white rounded-full transition-transform ${includeInactive ? "translate-x-5" : "translate-x-0"}`} />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {warehouses.length === 0 ? (
                      <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-4">
                        <p className="text-sm text-on-surface-variant font-bold">No warehouses yet.</p>
                      </div>
                    ) : (
                      warehouses.map((w) => (
                        <div key={w.id} className="bg-white/5 border border-white/10 rounded-xl px-5 py-4 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-white font-bold truncate">{w.name}</p>
                            <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">{w.isActive ? "Active" : "Inactive"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setEditing(w);
                                setEditName(w.name);
                                setEditActive(w.isActive);
                              }}
                              className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                              type="button"
                              title="Edit"
                            >
                              <Pencil className="h-5 w-5 text-primary" />
                            </button>
                            <button
                              onClick={async () => {
                                setErrorText(null);
                                setStatusText(null);
                                const r = await deleteWarehouse(w.id);
                                if (!r.success) {
                                  setErrorText(typeof r.error === "string" ? r.error : "Failed to delete warehouse");
                                  return;
                                }
                                setStatusText("Warehouse deleted");
                                await refreshWarehouses();
                              }}
                              className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                              type="button"
                              title="Delete"
                            >
                              <Trash2 className="h-5 w-5 text-error" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}

              {activeModule === "sms" ? (
                <div className="glass-card rounded-xl p-8 shadow-premium inner-glow space-y-6 border border-white/5">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white">
                  <Bell className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-white font-semibold">SMS</p>
                  <p className="text-neutral-500 text-xs">Configure gateways and templates for status alerts.</p>
                </div>

                {smsErrorText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-error/10 border border-error/20">
                    <AlertCircle className="h-5 w-5 text-error mt-0.5" />
                    <p className="text-sm text-error font-semibold">{smsErrorText}</p>
                  </div>
                ) : null}
                {smsStatusText ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-primary/10 border border-primary/20">
                    <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                    <p className="text-sm text-primary font-semibold">{smsStatusText}</p>
                  </div>
                ) : null}

                <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-5 py-4">
                  <div>
                    <p className="text-white font-bold text-sm">Enable SMS</p>
                    <p className="text-on-surface-variant text-xs">Turns on automatic sends from configured templates.</p>
                  </div>
                  <button onClick={() => setSmsEnabled((v) => !v)} className={`w-12 h-7 rounded-full p-1 transition-all ${smsEnabled ? "bg-primary" : "bg-white/10"}`} type="button">
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${smsEnabled ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Gateway</label>
                    <select
                      value={smsProvider}
                      onChange={(e) => setSmsProvider(e.target.value as any)}
                      className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none mt-2"
                    >
                      {Object.values(SmsProvider).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Sender ID (max 11)</label>
                    <input
                      value={smsSenderId}
                      onChange={(e) => setSmsSenderId(e.target.value)}
                      className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none mt-2"
                      type="text"
                      placeholder="PhoneShop"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">API Key</label>
                    <input
                      value={smsApiKey}
                      onChange={(e) => setSmsApiKey(e.target.value)}
                      className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none mt-2"
                      type="password"
                      placeholder={smsConfig?.hasApiKey ? `Saved (${smsConfig.apiKeyMasked})` : "Enter your API key"}
                    />
                  </div>

                  <button
                    onClick={async () => {
                      setSmsErrorText(null);
                      setSmsStatusText(null);
                      const r = await upsertSmsConfig({
                        isEnabled: smsEnabled,
                        provider: smsProvider,
                        senderId: smsSenderId.trim() || undefined,
                        ...(smsApiKey.trim() ? { apiKey: smsApiKey.trim() } : {}),
                      } as any);
                      if (!r.success) {
                        setSmsErrorText(typeof r.error === "string" ? r.error : "Failed to save");
                        return;
                      }
                      setSmsApiKey("");
                      setSmsStatusText("SMS settings saved.");
                      const cfg = await getSmsConfig();
                      if (cfg.success) setSmsConfig(cfg.data as any);
                    }}
                    className="w-full bg-primary text-on-primary font-bold py-3 px-4 rounded-full flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-primary/20"
                    type="button"
                  >
                    Save SMS Settings
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={testTo}
                      onChange={(e) => setTestTo(e.target.value)}
                      className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                      type="text"
                      placeholder="Test phone (233XXXXXXXXX)"
                    />
                    <button
                      onClick={async () => {
                        setSmsErrorText(null);
                        setSmsStatusText(null);
                        const r = await sendTestSms({ to: testTo.trim(), message: testMsg.trim() || "Test SMS from Phone Shop MS" });
                        if (!r.success) {
                          setSmsErrorText(typeof r.error === "string" ? r.error : "Test failed");
                          return;
                        }
                        setSmsStatusText("Test SMS queued/sent.");
                      }}
                      className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-black uppercase tracking-widest text-xs hover:bg-white/10 transition-all"
                      type="button"
                    >
                      Send Test
                    </button>
                  </div>
                  <textarea
                    value={testMsg}
                    onChange={(e) => setTestMsg(e.target.value)}
                    className="w-full min-h-[90px] bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                    placeholder="Test message"
                  />
                  <button
                    onClick={async () => {
                      setBalanceText(null);
                      const r = await checkSmsBalance();
                      if (!r.success) {
                        setBalanceText(typeof r.error === "string" ? r.error : "Failed");
                        return;
                      }
                      setBalanceText(String((r.data as any)?.raw || ""));
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-black uppercase tracking-widest text-xs hover:bg-white/10 transition-all"
                    type="button"
                  >
                    Check Balance
                  </button>
                  {balanceText ? <p className="text-xs text-on-surface-variant font-mono break-all">{balanceText}</p> : null}
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-1">Templates</p>
                    <p className="text-[10px] text-on-surface-variant">
                      Tags: {"{customerName} {customerPhone} {batchCode} {orderCode} {status} {items} {orderId} {amount} {receiptUrl} {trackingUrl} {paymentId} {soldBy}"}
                    </p>
                  </div>

                  {(
                    [
                      "batch_preorder_created",
                      "batch_preorder_in_transit",
                      "batch_preorder_received",
                      "batch_preorder_ready",
                      "batch_preorder_delivered",
                      "batch_preorder_cancelled",
                      "order_paid",
                      "order_dispatched",
                      "order_delivered",
                      "order_cancelled",
                      "pos_order_created",
                    ] as const
                  ).map((key) => {
                      const t = smsTemplates[key] || { key, isEnabled: true, body: "" };
                      return (
                        <div key={key} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">{key}</p>
                            <button
                              onClick={() => setSmsTemplates((prev) => ({ ...prev, [key]: { ...t, isEnabled: !t.isEnabled } }))}
                              className={`w-12 h-7 rounded-full p-1 transition-all ${t.isEnabled ? "bg-primary" : "bg-white/10"}`}
                              type="button"
                            >
                              <div className={`w-5 h-5 bg-white rounded-full transition-transform ${t.isEnabled ? "translate-x-5" : "translate-x-0"}`} />
                            </button>
                          </div>
                          <textarea
                            value={t.body}
                            onChange={(e) => setSmsTemplates((prev) => ({ ...prev, [key]: { ...t, body: e.target.value } }))}
                            className="w-full min-h-[90px] bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                            placeholder="Message body"
                          />
                          <button
                            onClick={async () => {
                              setSmsErrorText(null);
                              setSmsStatusText(null);
                              const r = await upsertSmsTemplate({ key, isEnabled: t.isEnabled, body: t.body });
                              if (!r.success) {
                                setSmsErrorText(typeof r.error === "string" ? r.error : "Failed to save template");
                                return;
                              }
                              setSmsStatusText(`Saved ${key}`);
                              const t2 = await listSmsTemplates();
                              if (t2.success) {
                                const map: any = {};
                                for (const row of (t2.data as any[]) || []) {
                                  map[row.key] = { key: row.key, isEnabled: Boolean(row.isEnabled), body: String(row.body || "") };
                                }
                                setSmsTemplates(map);
                              }
                            }}
                            className="w-full bg-primary/10 border border-primary/20 text-primary rounded-xl px-4 py-3 text-xs font-black uppercase tracking-widest hover:bg-primary/20 transition-all"
                            type="button"
                          >
                            Save Template
                          </button>
                        </div>
                      );
                    }
                  )}
                </div>
                </div>
              ) : null}

              {activeModule === "storefront" ? (
                <div className="glass-card rounded-xl p-8 shadow-premium inner-glow space-y-6 border border-white/5">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-primary/20 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest">Manager Only</span>
                        <h2 className="text-2xl font-semibold text-white">Storefront</h2>
                      </div>
                      <p className="text-on-surface-variant text-sm">Footer and social links shown on the public Storefront.</p>
                    </div>
                    <ShoppingBag className="text-primary h-8 w-8" />
                  </div>

                  <div className="space-y-6 bg-surface-container-lowest/50 p-6 rounded-lg border border-white/5">
                    <div className="space-y-3">
                      <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Ordering Mode</label>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <button
                          onClick={() => setStorefrontOrderMode(StorefrontOrderMode.ONLINE)}
                          className={`py-3 rounded-xl border font-black uppercase tracking-widest text-[10px] transition-all ${
                            storefrontOrderMode === StorefrontOrderMode.ONLINE
                              ? "bg-primary text-on-primary border-primary/30"
                              : "bg-surface-container-low border-white/10 text-white/80 hover:bg-white/5"
                          }`}
                          type="button"
                        >
                          Order on site
                        </button>
                        <button
                          onClick={() => setStorefrontOrderMode(StorefrontOrderMode.CALL)}
                          className={`py-3 rounded-xl border font-black uppercase tracking-widest text-[10px] transition-all ${
                            storefrontOrderMode === StorefrontOrderMode.CALL
                              ? "bg-primary text-on-primary border-primary/30"
                              : "bg-surface-container-low border-white/10 text-white/80 hover:bg-white/5"
                          }`}
                          type="button"
                        >
                          Call to order
                        </button>
                        <button
                          onClick={() => setStorefrontOrderMode(StorefrontOrderMode.DISABLED)}
                          className={`py-3 rounded-xl border font-black uppercase tracking-widest text-[10px] transition-all ${
                            storefrontOrderMode === StorefrontOrderMode.DISABLED
                              ? "bg-error text-on-primary border-error/30"
                              : "bg-surface-container-low border-white/10 text-white/80 hover:bg-white/5"
                          }`}
                          type="button"
                        >
                          Disable orders
                        </button>
                      </div>
                    </div>

                    {storefrontOrderMode === StorefrontOrderMode.CALL ? (
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Call Details</label>
                        <textarea
                          value={callToOrderDetails}
                          onChange={(e) => setCallToOrderDetails(e.target.value)}
                          className="w-full min-h-[90px] bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          placeholder="Phone: +233... • WhatsApp: https://wa.me/... • Address: ..."
                        />
                      </div>
                    ) : null}

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Condition Grades</label>
                      <textarea
                        value={conditionGradesDraft}
                        onChange={(e) => setConditionGradesDraft(e.target.value)}
                        className="w-full min-h-[140px] bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                        placeholder={(CONDITION_GRADES as readonly string[]).join("\n")}
                      />
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <p className="text-[10px] text-on-surface-variant">
                          One grade per line. Used across inventory imports, inflow, and preorder showcase.
                        </p>
                        <button
                          onClick={() => setConditionGradesDraft((CONDITION_GRADES as readonly string[]).join("\n"))}
                          className="bg-white/5 border border-white/10 text-white/80 hover:bg-white/10 rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-widest"
                          type="button"
                        >
                          Reset to defaults
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Footer Text</label>
                      <textarea
                        value={footerText}
                        onChange={(e) => setFooterText(e.target.value)}
                        className="w-full min-h-[90px] bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                        placeholder="Footer text"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Website URL</label>
                        <input
                          value={socialWebsite}
                          onChange={(e) => setSocialWebsite(e.target.value)}
                          className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          type="text"
                          placeholder="https://example.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Instagram URL</label>
                        <input
                          value={socialInstagram}
                          onChange={(e) => setSocialInstagram(e.target.value)}
                          className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          type="text"
                          placeholder="https://instagram.com/..."
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">X URL</label>
                        <input
                          value={socialX}
                          onChange={(e) => setSocialX(e.target.value)}
                          className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          type="text"
                          placeholder="https://x.com/..."
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Facebook URL</label>
                        <input
                          value={socialFacebook}
                          onChange={(e) => setSocialFacebook(e.target.value)}
                          className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          type="text"
                          placeholder="https://facebook.com/..."
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">WhatsApp Link</label>
                        <input
                          value={socialWhatsapp}
                          onChange={(e) => setSocialWhatsapp(e.target.value)}
                          className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none"
                          type="text"
                          placeholder="https://wa.me/233XXXXXXXXX"
                        />
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        const lines = conditionGradesDraft
                          .split("\n")
                          .map((x) => x.trim())
                          .filter(Boolean);
                        const deduped: string[] = [];
                        const seen = new Set<string>();
                        for (const g of lines) {
                          const key = g.toUpperCase();
                          if (seen.has(key)) continue;
                          seen.add(key);
                          deduped.push(g);
                          if (deduped.length >= 50) break;
                        }
                        if (!deduped.length) {
                          alert("Please add at least one condition grade.");
                          return;
                        }
                        const gradesRes = await upsertConditionGrades({ grades: deduped });
                        if (!gradesRes.success) {
                          alert(typeof (gradesRes as any).error === "string" ? (gradesRes as any).error : "Failed to update condition grades.");
                          return;
                        }
                        setStorefrontFooterText(footerText);
                        setStorefrontSocials({
                          website: socialWebsite.trim() || undefined,
                          instagram: socialInstagram.trim() || undefined,
                          x: socialX.trim() || undefined,
                          facebook: socialFacebook.trim() || undefined,
                          whatsapp: socialWhatsapp.trim() || undefined,
                        });
                        const res = await upsertStorefrontConfig({
                          storefrontOrderMode,
                          callToOrderDetails: storefrontOrderMode === StorefrontOrderMode.CALL ? callToOrderDetails.trim() : "",
                        } as any);
                        if (!res.success) {
                          alert(typeof (res as any).error === "string" ? (res as any).error : "Failed to update storefront ordering.");
                          return;
                        }
                        setConditionGradesDraft(deduped.join("\n"));
                        alert("Storefront settings updated!");
                      }}
                      className="w-full bg-primary text-on-primary font-bold py-3 px-4 rounded-full flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-primary/20"
                      type="button"
                    >
                      Save Storefront Settings
                    </button>
                  </div>
                </div>
              ) : null}

              {activeModule === "integrations" ? (
                <div className="space-y-6">
                  <div className="glass-card rounded-xl p-6 shadow-premium inner-glow flex items-center gap-4 group hover:border-primary/30 transition-all cursor-pointer">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <Globe className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-white font-semibold">Region & Localization</p>
                      <p className="text-neutral-500 text-xs">Kumasi, Ghana (GMT+0)</p>
                    </div>
                  </div>

                  <div className="glass-card rounded-xl p-6 shadow-premium inner-glow flex items-center gap-4 group hover:border-secondary/30 transition-all cursor-pointer">
                    <div className="w-12 h-12 rounded-full bg-secondary/10 flex items-center justify-center text-secondary">
                      <Shield className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-white font-semibold">Security Protocol</p>
                      <p className="text-neutral-500 text-xs">AES-256 Multi-Layer Active</p>
                    </div>
                  </div>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {editing && (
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
              <div className="flex items-start justify-between gap-6 mb-8">
                <div>
                  <h2 className="text-2xl font-black text-white mb-2">Edit Warehouse</h2>
                  <p className="text-on-surface-variant text-sm font-mono">{editing.id}</p>
                </div>
                <button onClick={() => setEditing(null)} className="p-2 text-on-surface-variant hover:text-white transition-colors" type="button">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider ml-1">Name</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-surface-container-low border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:ring-2 focus:ring-primary/50 transition-all outline-none mt-2"
                    type="text"
                  />
                </div>

                <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-5 py-4">
                  <div>
                    <p className="text-white font-bold text-sm">Active</p>
                    <p className="text-on-surface-variant text-xs">Inactive warehouses won’t show in selects.</p>
                  </div>
                  <button onClick={() => setEditActive((v) => !v)} className={`w-12 h-7 rounded-full p-1 transition-all ${editActive ? "bg-primary" : "bg-white/10"}`} type="button">
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${editActive ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setEditing(null)} className="flex-1 py-4 rounded-xl bg-white/5 text-white font-black uppercase tracking-widest text-xs border border-white/10 hover:bg-white/10 transition-all" type="button" disabled={isSavingWarehouse}>
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      if (!editing) return;
                      setIsSavingWarehouse(true);
                      setErrorText(null);
                      setStatusText(null);
                      const r = await updateWarehouse({ id: editing.id, name: editName.trim(), isActive: editActive });
                      if (!r.success) {
                        setErrorText(typeof r.error === "string" ? r.error : "Failed to update warehouse");
                        setIsSavingWarehouse(false);
                        return;
                      }
                      setEditing(null);
                      setStatusText("Warehouse updated");
                      await refreshWarehouses();
                      setIsSavingWarehouse(false);
                    }}
                    disabled={isSavingWarehouse || !editName.trim()}
                    className="flex-1 py-4 rounded-xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:brightness-110 active:scale-95 transition-all disabled:opacity-60"
                    type="button"
                  >
                    {isSavingWarehouse ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
