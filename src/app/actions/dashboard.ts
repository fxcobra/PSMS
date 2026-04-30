"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus, OrderStatus } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

type SeriesPoint = { day: string; value: number };
type QtySeriesPoint = { day: string; count: number; qty: number };

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

function parseReturnQty(desc: string | null) {
  if (!desc) return 0;
  try {
    const j = JSON.parse(desc);
    const qty = Number(j?.qty || 0);
    return Number.isFinite(qty) && qty > 0 ? qty : 0;
  } catch {
    return 0;
  }
}

export async function getDashboardOverview() {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role as string | undefined;
    if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT" && role !== "RIDER")) {
      return { success: false as const, error: "Unauthorized" };
    }
    const policyPrefixes = Array.isArray((session?.user as any)?.policy?.allowedPrefixes)
      ? (((session?.user as any).policy.allowedPrefixes as any[]) || []).map((x) => String(x))
      : [];
    const canSee = (prefix: string) => (policyPrefixes.length ? startsWithAny(prefix, policyPrefixes) : true);
    const canSeeChina = role === "MANAGER" && canSee("/inventory");
    const canSeeRma = canSee("/logistics/rma");
    const canSeePreorderShowcase = canSee("/admin/preorder-showcase");
    const canSeeCustomers = canSee("/admin/customers");
    const canSeeFinancials = canSee("/reports/financial");

    const now = new Date();
    const start7 = startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
    const start30 = startOfDay(new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000));

    const paidStatuses = [OrderStatus.PAID, OrderStatus.DELIVERED, OrderStatus.DISPATCHED] as const;

    const statusesForValue = [
      InventoryStatus.GHANA_HUB,
      InventoryStatus.IN_TRANSIT,
      InventoryStatus.SOLD,
      InventoryStatus.RMA,
      ...(canSeeChina ? [InventoryStatus.CHINA_WAREHOUSE] : []),
    ];

    const [
      productStatusAgg,
      productsForValue,
      productsLast7d,
      orderStatusAgg,
      ordersLast7d,
      revenuePaidAgg,
      preorderShowcaseActiveCount,
      returnEventsLast7d,
      customersNew30d,
      financial30dAgg,
    ] = await Promise.all([
      prisma.product.groupBy({ by: ["status"], _sum: { quantity: true } }),
      prisma.product.findMany({
        where: { status: { in: statusesForValue } },
        select: { status: true, price: true, quantity: true },
      }),
      prisma.product.findMany({
        where: { createdAt: { gte: start7 } },
        select: { createdAt: true, quantity: true },
      }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.order.findMany({
        where: { createdAt: { gte: start7 } },
        select: { createdAt: true, status: true },
      }),
      prisma.order.aggregate({
        where: { status: { in: paidStatuses as any } },
        _sum: { totalAmount: true },
      }),
      canSeePreorderShowcase
        ? (prisma as any).preorderShowcaseItem?.count?.({ where: { isActive: true } }).catch(() => 0)
        : 0,
      canSeeRma
        ? prisma.orderEvent.findMany({
            where: { key: { startsWith: "pos_return:" }, createdAt: { gte: start7 } },
            select: { createdAt: true, desc: true },
          })
        : [],
      canSeeCustomers ? (prisma as any).user?.count?.({ where: { role: "CUSTOMER", createdAt: { gte: start30 } } }).catch(() => 0) : 0,
      canSeeFinancials
        ? prisma.order.aggregate({
            where: { status: { in: paidStatuses as any }, createdAt: { gte: start30 } },
            _sum: { totalAmount: true, deliveryFee: true },
            _avg: { totalAmount: true },
            _count: { _all: true },
          })
        : null,
    ]);

    const byStatusQty = new Map<InventoryStatus, number>();
    const byStatusValue = new Map<InventoryStatus, number>();
    for (const r of productStatusAgg as any[]) {
      byStatusQty.set(r.status as InventoryStatus, Number(r?._sum?.quantity || 0) || 0);
    }
    for (const p of productsForValue as any[]) {
      const q = p.quantity || 1;
      byStatusValue.set(p.status, (byStatusValue.get(p.status) || 0) + (p.price || 0) * q);
    }

    const ordersByStatus = new Map<OrderStatus, number>();
    for (const r of orderStatusAgg as any[]) {
      ordersByStatus.set(r.status as OrderStatus, Number(r?._count?._all || 0) || 0);
    }
    const revenuePaid = Number((revenuePaidAgg as any)?._sum?.totalAmount || 0) || 0;

    const seriesInventory: SeriesPoint[] = [];
    const seriesOrders: SeriesPoint[] = [];
    const seriesReturns: QtySeriesPoint[] = [];
    for (let i = 0; i < 7; i++) {
      const day = startOfDay(new Date(start7.getTime() + i * 24 * 60 * 60 * 1000));
      const next = new Date(day.getTime() + 24 * 60 * 60 * 1000);
      const label = `${day.getMonth() + 1}/${day.getDate()}`;
      const addedQty = productsLast7d
        .filter((p) => p.createdAt >= day && p.createdAt < next)
        .reduce((sum, p) => sum + (p.quantity || 1), 0);
      const paidCount = ordersLast7d.filter((o) => o.createdAt >= day && o.createdAt < next && paidStatuses.includes(o.status as any)).length;
      seriesInventory.push({ day: label, value: addedQty });
      seriesOrders.push({ day: label, value: paidCount });

      if (canSeeRma) {
        const dayEvents = (returnEventsLast7d as any[]).filter((e) => e.createdAt >= day && e.createdAt < next);
        const qty = dayEvents.reduce((sum, e) => sum + parseReturnQty(e.desc || null), 0);
        seriesReturns.push({ day: label, count: dayEvents.length, qty });
      }
    }

    return {
      success: true as const,
      data: {
        inventory: {
          inChinaQty: canSeeChina ? byStatusQty.get(InventoryStatus.CHINA_WAREHOUSE) || 0 : 0,
          inTransitQty: byStatusQty.get(InventoryStatus.IN_TRANSIT) || 0,
          inGhanaQty: byStatusQty.get(InventoryStatus.GHANA_HUB) || 0,
          soldQty: byStatusQty.get(InventoryStatus.SOLD) || 0,
          rmaQty: canSeeRma ? byStatusQty.get(InventoryStatus.RMA) || 0 : 0,
          inChinaValue: canSeeChina ? byStatusValue.get(InventoryStatus.CHINA_WAREHOUSE) || 0 : 0,
          inTransitValue: byStatusValue.get(InventoryStatus.IN_TRANSIT) || 0,
          inGhanaValue: byStatusValue.get(InventoryStatus.GHANA_HUB) || 0,
          soldValue: byStatusValue.get(InventoryStatus.SOLD) || 0,
        },
        orders: {
          pending: ordersByStatus.get(OrderStatus.PENDING) || 0,
          paid: ordersByStatus.get(OrderStatus.PAID) || 0,
          dispatched: ordersByStatus.get(OrderStatus.DISPATCHED) || 0,
          delivered: ordersByStatus.get(OrderStatus.DELIVERED) || 0,
          revenuePaid,
        },
        series: {
          inventoryAddedLast7d: seriesInventory,
          paidOrdersLast7d: seriesOrders,
          returnsLast7d: canSeeRma ? seriesReturns : null,
        },
        widgets: {
          preorderShowcaseActiveCount: canSeePreorderShowcase ? Number(preorderShowcaseActiveCount || 0) || 0 : null,
          customersNewLast30d: canSeeCustomers ? Number(customersNew30d || 0) || 0 : null,
          financialLast30d: canSeeFinancials
            ? {
                paidOrders: Number((financial30dAgg as any)?._count?._all || 0) || 0,
                revenue: Number((financial30dAgg as any)?._sum?.totalAmount || 0) || 0,
                deliveryFees: Number((financial30dAgg as any)?._sum?.deliveryFee || 0) || 0,
                avgOrderValue: Number((financial30dAgg as any)?._avg?.totalAmount || 0) || 0,
              }
            : null,
        },
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load dashboard overview" };
  }
}
