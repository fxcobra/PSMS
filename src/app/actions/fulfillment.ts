"use server";

import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { sendOrderStatusSms } from "@/app/actions/orderSms";

export async function listAllOrders(opts: { page?: number; take?: number; search?: string; status?: OrderStatus }) {
  try {
    const { page = 1, take = 20, search, status } = opts;
    const skip = (page - 1) * take;

    const where: any = {};
    if (status) where.status = status;
    const q = String(search || "").trim();
    if (q) {
      where.OR = [
        { id: { contains: q } },
        { paymentId: { contains: q } },
        { customer: { is: { name: { contains: q } } } },
        { customer: { is: { email: { contains: q } } } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { products: true, customer: true, items: { include: { product: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.order.count({ where }),
    ]);

    return { success: true as const, data: orders, total };
  } catch (err) {
    return { success: false as const, error: "Failed to list orders" };
  }
}

export async function listPickupQueue() {
  try {
    const orders = await prisma.order.findMany({
      where: { status: OrderStatus.PAID },
      include: { products: true, customer: true },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    return { success: true as const, data: orders };
  } catch {
    return { success: false as const, error: "Failed to load pickup queue" };
  }
}

export async function listRecentDelivered() {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const orders = await prisma.order.findMany({
      where: { status: OrderStatus.DELIVERED, updatedAt: { gte: start } },
      include: { products: true, customer: true },
      orderBy: { updatedAt: "desc" },
      take: 10,
    });
    return { success: true as const, data: orders };
  } catch {
    return { success: false as const, error: "Failed to load recent deliveries" };
  }
}

const LookupSchema = z.object({
  query: z.string().min(1),
});

export async function lookupOrderForFulfillment(input: z.infer<typeof LookupSchema>) {
  try {
    const { query } = LookupSchema.parse(input);
    const q = query.trim();

    const byId = await prisma.order.findFirst({
      where: { OR: [{ id: q }, { paymentId: q }] },
      include: { products: true, customer: true },
    });
    if (byId) return { success: true as const, data: byId };

    const byIdentifier = await prisma.order.findFirst({
      where: { products: { some: { identifier: q } } },
      include: { products: true, customer: true },
    });
    if (byIdentifier) return { success: true as const, data: byIdentifier };

    return { success: false as const, error: "No order found for this code" };
  } catch {
    return { success: false as const, error: "Lookup failed" };
  }
}

export async function markOrderDelivered(orderId: string) {
  try {
    if (!orderId) return { success: false as const, error: "Invalid order id" };

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.DELIVERED },
        include: { products: true, customer: true },
      });

      await tx.orderEvent.upsert({
        where: { orderId_key: { orderId, key: `status:${OrderStatus.DELIVERED}` } },
        create: {
          orderId,
          key: `status:${OrderStatus.DELIVERED}`,
          title: "Delivered",
          desc: "Marked as delivered by agent.",
        },
        update: {
          title: "Delivered",
          desc: "Marked as delivered by agent.",
        },
      });

      return o;
    });

    await sendOrderStatusSms({ orderId, status: OrderStatus.DELIVERED });

    return { success: true as const, data: updated };
  } catch {
    return { success: false as const, error: "Failed to mark delivered" };
  }
}
