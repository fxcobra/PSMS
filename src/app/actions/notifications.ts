"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus, OrderStatus } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppRole, isAppRole } from "@/lib/rbac";

type Notif = {
  id: string;
  createdAt: Date;
  kind: "batch" | "inventory" | "order" | "payment";
  title: string;
  desc: string;
  href?: string;
};

export async function getNotifications() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return { success: true as const, data: [] as Notif[] };
    const roleRaw = (session?.user as any)?.role;
    const role: AppRole = isAppRole(roleRaw) ? roleRaw : "CUSTOMER";

    const take = 20;

    const includeGlobal = role === "MANAGER" || role === "AGENT";
    const includeInventory = role === "MANAGER" || role === "AGENT";

    const [batches, orders, products] = await Promise.all([
      includeGlobal
        ? prisma.batch.findMany({
            orderBy: { createdAt: "desc" },
            take: 10,
            include: { _count: { select: { products: true } } },
          })
        : Promise.resolve([] as any[]),
      prisma.order.findMany({
        where:
          role === "CUSTOMER"
            ? { customerId: userId }
            : role === "RIDER"
              ? { riderId: userId }
              : {},
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      includeInventory
        ? prisma.product.findMany({
            orderBy: { createdAt: "desc" },
            take: 10,
          })
        : Promise.resolve([] as any[]),
    ]);

    const batchNotifs: Notif[] = batches.map((b: any) => ({
      id: `batch:${b.id}`,
      createdAt: b.createdAt,
      kind: "batch",
      title: "Batch Created",
      desc: `${b.name ? `${b.name} • ` : ""}${b.code} • ${b.origin || "—"} • Items: ${b._count?.products || 0}`,
      href: `/batches/${b.id}`,
    }));

    const orderNotifs: Notif[] = orders.map((o: any) => ({
      id: `order:${o.id}`,
      createdAt: o.updatedAt || o.createdAt,
      kind: o.status === OrderStatus.PAID ? "payment" : "order",
      title: o.status === OrderStatus.PAID ? "Payment Confirmed" : "Order Update",
      desc: `Order ${o.id.slice(0, 8).toUpperCase()} • ${o.status} • ₵ ${Number(o.totalAmount || 0).toLocaleString()}`,
      href: role === "CUSTOMER" ? `/orders` : `/orders/track/${o.id}`,
    }));

    const productNotifs: Notif[] = products.map((p: any) => ({
      id: `product:${p.id}`,
      createdAt: p.createdAt,
      kind: "inventory",
      title: "Inventory Added",
      desc: `${p.name} • Qty: ${p.quantity || 1} • ${p.status === InventoryStatus.CHINA_WAREHOUSE ? "China Warehouse" : p.status}`,
    }));

    const items = [...batchNotifs, ...orderNotifs, ...productNotifs]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, take);

    return { success: true as const, data: items };
  } catch (e) {
    return { success: false as const, error: "Failed to load notifications" };
  }
}
