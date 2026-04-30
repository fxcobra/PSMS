"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SmsProvider, SmsSendStatus } from "@prisma/client";
import { z } from "zod";

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

function digitsOnly(v: string) {
  return String(v || "").replace(/[^\d]/g, "");
}

function normalizeGhanaPhone(v: string) {
  const d = digitsOnly(v);
  if (!d) return "";
  if (d.startsWith("0") && d.length === 10) return d;
  if (d.startsWith("233") && d.length === 12) return "0" + d.slice(3);
  return d;
}

export type SmsSendResult = { status: SmsSendStatus; code?: string; raw?: string; error?: string };

function smsNotifyError(code: string) {
  if (code === "1002") return "SMS sending failed (1002)";
  if (code === "1003") return "Insufficient balance (1003)";
  if (code === "1004") return "Invalid API key (1004)";
  if (code === "1005") return "Invalid phone number (1005)";
  if (code === "1006") return "Invalid Sender ID (1006) — must be <= 11 characters";
  if (code === "1008") return "Empty message (1008)";
  if (code === "1000") return "Message submitted successfully (1000)";
  if (code === "1007") return "Message scheduled for later delivery (1007)";
  return `SmsNotify response: ${code}`;
}

const DEFAULT_SMS_TEMPLATES: Record<string, { isEnabled: boolean; body: string }> = {
  batch_preorder_created: { isEnabled: true, body: "Hello {customerName}. Your preorder {orderCode} has been created for batch {batchCode}." },
  batch_preorder_in_transit: { isEnabled: true, body: "Hello {customerName}. Your preorder {orderCode} is now in transit." },
  batch_preorder_received: { isEnabled: true, body: "Hello {customerName}. Your preorder {orderCode} has been received at our hub." },
  batch_preorder_ready: { isEnabled: true, body: "Hello {customerName}. Your preorder {orderCode} is ready for pickup/delivery." },
  batch_preorder_delivered: { isEnabled: true, body: "Hello {customerName}. Your preorder {orderCode} has been delivered. Thank you." },
  batch_preorder_cancelled: { isEnabled: true, body: "Hello {customerName}. Your preorder {orderCode} has been cancelled." },
  pos_order_created: { isEnabled: true, body: "Thank you {customerName}. Order created. Amount: GHS {amount}. Track: {trackingUrl}" },
  order_paid: { isEnabled: true, body: "Hello {customerName}. Payment confirmed. Amount: GHS {amount}. Track: {trackingUrl}" },
  order_dispatched: { isEnabled: true, body: "Hello {customerName}. Your order has been dispatched. Track: {trackingUrl}" },
  order_delivered: { isEnabled: true, body: "Hello {customerName}. Your order has been delivered. Track: {trackingUrl}" },
  order_cancelled: { isEnabled: true, body: "Hello {customerName}. Your order has been cancelled." },
};

async function ensureSmsTemplates() {
  const existing = await prisma.smsTemplate.findMany({ select: { key: true } });
  const existingSet = new Set(existing.map((x) => x.key));
  const toCreate = Object.entries(DEFAULT_SMS_TEMPLATES)
    .filter(([k]) => !existingSet.has(k))
    .map(([key, v]) => ({ key, isEnabled: v.isEnabled, body: v.body }));
  if (!toCreate.length) return;
  await prisma.smsTemplate.createMany({ data: toCreate, skipDuplicates: true });
}

async function getSmsConfigInternal() {
  const cfg = await prisma.smsConfig.findFirst({ orderBy: { createdAt: "asc" } });
  const out = cfg ? cfg : await prisma.smsConfig.create({ data: { isEnabled: false, provider: SmsProvider.SMS_NOTIFY_GHANA } });
  await ensureSmsTemplates();
  return out;
}

export async function getSmsConfig() {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const cfg = await getSmsConfigInternal();
    const apiKey = cfg.apiKey ? String(cfg.apiKey) : "";
    const masked = apiKey ? apiKey.slice(0, 4) + "…" + apiKey.slice(-3) : "";
    return {
      success: true as const,
      data: {
        id: cfg.id,
        isEnabled: cfg.isEnabled,
        provider: cfg.provider,
        senderId: cfg.senderId || "",
        apiKeyMasked: masked,
        hasApiKey: Boolean(apiKey),
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load SMS config" };
  }
}

const UpsertSmsConfigSchema = z.object({
  isEnabled: z.boolean().optional(),
  provider: z.nativeEnum(SmsProvider).optional(),
  apiKey: z.string().optional(),
  senderId: z.string().trim().max(11).optional(),
});

export async function upsertSmsConfig(input: z.infer<typeof UpsertSmsConfigSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = UpsertSmsConfigSchema.parse(input);
    const cfg = await getSmsConfigInternal();
    const updated = await prisma.smsConfig.update({
      where: { id: cfg.id },
      data: {
        ...(v.isEnabled !== undefined ? { isEnabled: v.isEnabled } : {}),
        ...(v.provider !== undefined ? { provider: v.provider } : {}),
        ...(v.senderId !== undefined ? { senderId: v.senderId || null } : {}),
        ...(v.apiKey !== undefined ? { apiKey: v.apiKey?.trim() ? v.apiKey.trim() : null } : {}),
      },
    });
    return { success: true as const, data: { id: updated.id } };
  } catch {
    return { success: false as const, error: "Failed to save SMS config" };
  }
}

export async function listSmsTemplates() {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    await ensureSmsTemplates();
    const templates = await prisma.smsTemplate.findMany({ orderBy: { key: "asc" } });
    return { success: true as const, data: templates };
  } catch {
    return { success: false as const, error: "Failed to load templates" };
  }
}

const UpsertTemplateSchema = z.object({
  key: z.string().trim().min(3),
  isEnabled: z.boolean().optional(),
  body: z.string().trim().min(1).optional(),
});

export async function upsertSmsTemplate(input: z.infer<typeof UpsertTemplateSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = UpsertTemplateSchema.parse(input);
    const existing = await prisma.smsTemplate.findUnique({ where: { key: v.key } });
    const t = existing
      ? await prisma.smsTemplate.update({
          where: { key: v.key },
          data: { ...(v.isEnabled !== undefined ? { isEnabled: v.isEnabled } : {}), ...(v.body !== undefined ? { body: v.body } : {}) },
        })
      : await prisma.smsTemplate.create({
          data: { key: v.key, isEnabled: v.isEnabled ?? true, body: v.body || "" },
        });
    return { success: true as const, data: t };
  } catch {
    return { success: false as const, error: "Failed to save template" };
  }
}

function renderTags(body: string, tags: Record<string, string>) {
  let out = String(body || "");
  for (const [k, v] of Object.entries(tags)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

async function sendViaSmsNotifyGhana(params: { apiKey: string; to: string; msg: string; senderId?: string | null }): Promise<SmsSendResult> {
  const to = normalizeGhanaPhone(params.to);
  if (!to) return { status: SmsSendStatus.FAILED, error: "Invalid phone number" };
  const url = new URL("http://sms.smsnotifygh.com/smsapi");
  url.searchParams.set("key", params.apiKey);
  url.searchParams.set("to", to);
  url.searchParams.set("msg", params.msg);
  if (params.senderId) url.searchParams.set("sender_id", params.senderId);

  const res = await fetch(url.toString(), { method: "GET", cache: "no-store" as any });
  const raw = (await res.text()).trim();
  const code = raw.match(/\b(1000|1002|1003|1004|1005|1006|1007|1008)\b/)?.[1] || raw;

  if (code === "1000" || code === "1007") return { status: SmsSendStatus.SENT, code, raw };
  return { status: SmsSendStatus.FAILED, code, raw, error: smsNotifyError(code) };
}

export async function sendSmsInternal(input: { to: string; eventKey?: string; message: string }) {
  const cfg = await getSmsConfigInternal();
  const provider = cfg.provider;

  if (!cfg.isEnabled) {
    await prisma.smsLog.create({
      data: { to: input.to, eventKey: input.eventKey || null, provider, status: SmsSendStatus.SKIPPED, message: input.message },
    });
    return { success: true as const, data: { status: SmsSendStatus.SKIPPED } };
  }

  const apiKey = cfg.apiKey ? String(cfg.apiKey) : "";
  if (provider === SmsProvider.SMS_NOTIFY_GHANA) {
    if (!apiKey) {
      await prisma.smsLog.create({
        data: { to: input.to, eventKey: input.eventKey || null, provider, status: SmsSendStatus.FAILED, message: input.message, error: "Missing API key" },
      });
      return { success: false as const, error: "Missing SMS API key" };
    }
    try {
      const r = await sendViaSmsNotifyGhana({ apiKey, to: input.to, msg: input.message, senderId: cfg.senderId || null });
      await prisma.smsLog.create({
        data: {
          to: input.to,
          eventKey: input.eventKey || null,
          provider,
          status: r.status,
          message: input.message,
          responseCode: r.code || null,
          responseBody: r.raw || null,
          error: r.status === SmsSendStatus.FAILED ? r.error || null : null,
        },
      });
      if (r.status === SmsSendStatus.SENT) return { success: true as const, data: r };
      return { success: false as const, error: r.error || "SMS sending failed", data: r };
    } catch (e: any) {
      await prisma.smsLog.create({
        data: { to: input.to, eventKey: input.eventKey || null, provider, status: SmsSendStatus.FAILED, message: input.message, error: e?.message || "Failed" },
      });
      return { success: false as const, error: "SMS sending failed" };
    }
  }

  await prisma.smsLog.create({
    data: { to: input.to, eventKey: input.eventKey || null, provider, status: SmsSendStatus.FAILED, message: input.message, error: "Provider not configured" },
  });
  return { success: false as const, error: "SMS provider not configured" };
}

const SendTestSchema = z.object({
  to: z.string().trim().min(6),
  message: z.string().trim().min(1).max(600),
});

export async function sendTestSms(input: z.infer<typeof SendTestSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = SendTestSchema.parse(input);
    return await sendSmsInternal({ to: v.to, message: v.message, eventKey: "test" });
  } catch (e: any) {
    if (e instanceof z.ZodError) {
      return { success: false as const, error: e.issues[0]?.message || "Invalid test SMS input" };
    }
    return { success: false as const, error: e?.message || "Failed to send test SMS" };
  }
}

export async function checkSmsBalance() {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const cfg = await getSmsConfigInternal();
    if (cfg.provider !== SmsProvider.SMS_NOTIFY_GHANA) return { success: false as const, error: "Balance check not supported for this provider" };
    const apiKey = cfg.apiKey ? String(cfg.apiKey) : "";
    if (!apiKey) return { success: false as const, error: "Missing API key" };
    const url = new URL("http://sms.smsnotifygh.com/api/smsapibalance");
    url.searchParams.set("key", apiKey);
    const res = await fetch(url.toString(), { method: "GET", cache: "no-store" as any });
    const raw = (await res.text()).trim();
    return { success: true as const, data: { raw } };
  } catch {
    return { success: false as const, error: "Failed to check balance" };
  }
}

export async function renderAndSendTemplate(input: { to: string; templateKey: string; tags: Record<string, string> }) {
  const cfg = await getSmsConfigInternal();
  const t = await prisma.smsTemplate.findUnique({ where: { key: input.templateKey } });
  if (!t || !t.isEnabled) {
    await prisma.smsLog.create({
      data: { to: input.to, eventKey: input.templateKey, provider: cfg.provider, status: SmsSendStatus.SKIPPED, message: "" },
    });
    return { success: true as const, data: { status: SmsSendStatus.SKIPPED } };
  }
  const body = String(t.body || "").trim();
  if (!body) {
    await prisma.smsLog.create({
      data: { to: input.to, eventKey: input.templateKey, provider: cfg.provider, status: SmsSendStatus.FAILED, message: "", error: "Empty template body" },
    });
    return { success: false as const, error: "SMS template body is empty" };
  }
  const message = renderTags(body, input.tags);
  return await sendSmsInternal({ to: input.to, message, eventKey: input.templateKey });
}
