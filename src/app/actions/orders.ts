"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Role } from "@prisma/client";

export async function getMyOrders() {
  try {
    const session = await getServerSession(authOptions);
    const customerId = session?.user?.id;
    if (!customerId) return { success: false as const, error: "Unauthorized" };

    const orders = await prisma.order.findMany({
      where: { customerId },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        deliveryName: true,
        deliveryTimeframe: true,
        deliveryType: true,
        createdAt: true,
        paymentId: true,
        products: { select: { id: true, name: true, image: true } },
        items: { select: { quantity: true, product: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true as const, data: orders };
  } catch (error) {
    return { success: false as const, error: "Failed to fetch orders" };
  }
}

export async function getOrderTracking(orderId: string) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    const role = (session?.user as any)?.role as Role | undefined;
    if (!userId) return { success: false as const, error: "Unauthorized" };
    if (!orderId) return { success: false as const, error: "Invalid order id" };

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        customerId: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        totalAmount: true,
        paymentId: true,
        deliveryType: true,
        deliveryName: true,
        deliveryTimeframe: true,
        deliveryAddress: true,
        products: { select: { id: true, name: true, specs: true, image: true, identifier: true } },
        items: { select: { quantity: true, product: { select: { name: true } } } },
      },
    });
    if (!order) return { success: false as const, error: "Order not found" };

    const isPrivileged = role === Role.MANAGER || role === Role.AGENT || role === Role.RIDER;
    if (!isPrivileged && order.customerId !== userId) return { success: false as const, error: "Forbidden" };

    const events = await prisma.orderEvent.findMany({
      where: { orderId },
      orderBy: { createdAt: "desc" },
      select: { id: true, key: true, title: true, desc: true, location: true, createdAt: true },
    });

    const filtered = events.filter((e) => {
      const key = String(e.key || "");
      const title = String(e.title || "").toLowerCase();
      if (key === "pos_meta") return false;
      if (title.includes("pos meta")) return false;
      return true;
    });

    return { success: true as const, data: { order, events: filtered } };
  } catch {
    return { success: false as const, error: "Failed to load tracking" };
  }
}
