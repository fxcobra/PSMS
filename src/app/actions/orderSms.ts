"use server";

import { prisma } from "@/lib/prisma";
import { renderAndSendTemplate } from "@/app/actions/sms";
import { OrderStatus } from "@prisma/client";

function fmtMoney(v: any) {
  const n = Number(v || 0);
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function appUrl() {
  return (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

async function getOrderForSms(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      totalAmount: true,
      paymentId: true,
      customer: { select: { name: true, phone: true } },
      items: { select: { quantity: true, product: { select: { name: true } } } },
      events: { where: { key: "pos_meta" }, select: { desc: true } },
    },
  });
}

function extractSoldBy(events: Array<{ desc: string | null }>) {
  const raw = events?.[0]?.desc;
  if (!raw) return "Online";
  try {
    const j = JSON.parse(raw);
    return j?.cashierName ? String(j.cashierName) : "Online";
  } catch {
    return "Online";
  }
}

export async function sendOrderStatusSms(input: { orderId: string; status: OrderStatus }) {
  try {
    const o = await getOrderForSms(input.orderId);
    if (!o) return { success: false as const, error: "Order not found" };
    const to = o.customer?.phone ? String(o.customer.phone) : "";
    if (!to) {
      return { success: true as const, data: { skipped: true } };
    }

    const receiptUrl = `${appUrl()}/orders/receipt/${o.id}`;
    const trackingUrl = `${appUrl()}/orders/track/${o.id}`;
    const items = (o.items || [])
      .slice(0, 4)
      .map((it) => `${it.product?.name || "Item"} x${Math.max(1, Number(it.quantity || 1))}`)
      .join(", ");

    return await renderAndSendTemplate({
      to,
      templateKey: `order_${String(input.status).toLowerCase()}`,
      tags: {
        customerName: String(o.customer?.name || ""),
        customerPhone: to,
        orderId: o.id,
        status: String(input.status),
        amount: fmtMoney(o.totalAmount),
        receiptUrl,
        trackingUrl,
        paymentId: String(o.paymentId || ""),
        soldBy: extractSoldBy(o.events || []),
        items,
      },
    });
  } catch {
    return { success: false as const, error: "Failed to send order SMS" };
  }
}

export async function sendPosOrderCreatedSms(input: { orderId: string }) {
  try {
    const o = await getOrderForSms(input.orderId);
    if (!o) return { success: false as const, error: "Order not found" };
    const to = o.customer?.phone ? String(o.customer.phone) : "";
    if (!to) return { success: true as const, data: { skipped: true } };
    const receiptUrl = `${appUrl()}/orders/receipt/${o.id}`;
    const trackingUrl = `${appUrl()}/orders/track/${o.id}`;
    const items = (o.items || [])
      .slice(0, 4)
      .map((it) => `${it.product?.name || "Item"} x${Math.max(1, Number(it.quantity || 1))}`)
      .join(", ");
    return await renderAndSendTemplate({
      to,
      templateKey: "pos_order_created",
      tags: {
        customerName: String(o.customer?.name || ""),
        customerPhone: to,
        orderId: o.id,
        status: String(o.status),
        amount: fmtMoney(o.totalAmount),
        receiptUrl,
        trackingUrl,
        paymentId: String(o.paymentId || ""),
        soldBy: extractSoldBy(o.events || []),
        items,
      },
    });
  } catch {
    return { success: false as const, error: "Failed to send POS SMS" };
  }
}
