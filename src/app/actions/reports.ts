"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { z } from "zod";
import { DeliveryType, OrderStatus } from "@prisma/client";

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

async function requireManagerWithPrefix(prefix: string) {
  const session = await requireManager();
  if (!session) return null;
  const policyPrefixes = Array.isArray((session?.user as any)?.policy?.allowedPrefixes)
    ? (((session?.user as any).policy.allowedPrefixes as any[]) || []).map((x) => String(x))
    : [];
  if (!policyPrefixes.length) return session;
  if (!startsWithAny(prefix, policyPrefixes)) return null;
  return session;
}
const FinancialSchema = z.object({
  days: z.number().int().positive().max(365).optional(),
});

export async function getFinancialReport(input?: z.infer<typeof FinancialSchema>) {
  try {
    const s = await requireManagerWithPrefix("/reports/financial");
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = FinancialSchema.parse(input || {});
    const days = v.days ?? 30;
    const to = new Date();
    const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);

    const orders = await prisma.order.findMany({
      where: {
        status: { in: [OrderStatus.PAID, OrderStatus.DISPATCHED, OrderStatus.DELIVERED] },
        createdAt: { gte: from, lte: to },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        status: true,
        totalAmount: true,
        deliveryFee: true,
        deliveryName: true,
        deliveryType: true,
        items: {
          select: {
            productId: true,
            quantity: true,
            unitPrice: true,
            product: { select: { name: true, brand: true, category: true, batchId: true, purchaseCny: true, fxRateCnyToGhs: true } },
          },
        },
      },
      take: 2000,
    });

    const dayKey = (d: Date) => d.toISOString().slice(0, 10);
    const daily = new Map<string, { revenue: number; orders: number }>();
    const topProducts = new Map<string, { name: string; brand: string; units: number; revenue: number }>();
    const topBrands = new Map<string, { units: number; revenue: number }>();

    let revenue = 0;
    let deliveryFees = 0;
    let itemRevenue = 0;
    let cogsEstimateGhs = 0;

    for (const o of orders) {
      const k = dayKey(o.createdAt);
      const prev = daily.get(k) || { revenue: 0, orders: 0 };
      prev.revenue += Number(o.totalAmount || 0);
      prev.orders += 1;
      daily.set(k, prev);

      revenue += Number(o.totalAmount || 0);
      deliveryFees += Number(o.deliveryFee || 0);

      for (const it of o.items || []) {
        const qty = Math.max(1, Number(it.quantity || 1));
        const unit = Number(it.unitPrice || 0);
        const line = unit * qty;
        itemRevenue += line;

        const purchaseCny = Number((it as any).product?.purchaseCny || 0);
        const fx = Number((it as any).product?.fxRateCnyToGhs || 0);
        if (purchaseCny > 0 && fx > 0) {
          cogsEstimateGhs += purchaseCny * fx * qty;
        }

        const name = it.product?.name || "Item";
        const brand = it.product?.brand || "—";
        const pPrev = topProducts.get(it.productId) || { name, brand, units: 0, revenue: 0 };
        pPrev.units += qty;
        pPrev.revenue += line;
        topProducts.set(it.productId, pPrev);

        const bPrev = topBrands.get(brand) || { units: 0, revenue: 0 };
        bPrev.units += qty;
        bPrev.revenue += line;
        topBrands.set(brand, bPrev);
      }
    }

    const batchIds = Array.from(
      new Set(
        orders
          .flatMap((o) => (o.items || []).map((it: any) => it.product?.batchId).filter(Boolean))
          .map((x) => String(x))
      )
    );

    let shippingAllocatedGhs = 0;
    if (batchIds.length) {
      const [batchCosts, batchQtys] = await Promise.all([
        prisma.batch.findMany({ where: { id: { in: batchIds } }, select: { id: true, shippingCostGhs: true } }),
        prisma.product.groupBy({ by: ["batchId"], where: { batchId: { in: batchIds } }, _sum: { quantity: true } }),
      ]);

      const shipByBatch = new Map<string, number>(batchCosts.map((b) => [b.id, Number((b as any).shippingCostGhs || 0)]));
      const qtyByBatch = new Map<string, number>(batchQtys.map((r: any) => [String(r.batchId), Number(r._sum?.quantity || 0)]));

      for (const o of orders) {
        for (const it of o.items as any[]) {
          const bid = it.product?.batchId ? String(it.product.batchId) : "";
          if (!bid) continue;
          const ship = shipByBatch.get(bid) || 0;
          const totalQty = qtyByBatch.get(bid) || 0;
          const qty = Math.max(1, Number(it.quantity || 1));
          if (ship > 0 && totalQty > 0) {
            shippingAllocatedGhs += ship * (qty / totalQty);
          }
        }
      }
    }

    const grossProfitGhs = itemRevenue - cogsEstimateGhs;
    const netProfitGhs = itemRevenue - cogsEstimateGhs - shippingAllocatedGhs;
    const netMarginPct = itemRevenue > 0 ? (netProfitGhs / itemRevenue) * 100 : 0;

    const series = Array.from(daily.entries())
      .map(([date, v]) => ({ date, revenue: v.revenue, orders: v.orders }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    const topProductList = Array.from(topProducts.entries())
      .map(([productId, v]) => ({ productId, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const topBrandList = Array.from(topBrands.entries())
      .map(([brand, v]) => ({ brand, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    return {
      success: true as const,
      data: {
        range: { from: from.toISOString(), to: to.toISOString(), days },
        totals: {
          revenue,
          orders: orders.length,
          avgOrder: orders.length ? revenue / orders.length : 0,
          deliveryFees,
          itemRevenue,
          cogsEstimateGhs,
          shippingAllocatedGhs,
          grossProfitGhs,
          netProfitGhs,
          netMarginPct,
        },
        series,
        topProducts: topProductList,
        topBrands: topBrandList,
        latestOrders: orders.slice(0, 25),
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load financial report" };
  }
}

const InsightsSchema = z.object({
  months: z.number().int().positive().max(24).optional(),
});

export async function getInsightsReport(input?: z.infer<typeof InsightsSchema>) {
  try {
    const s = await requireManagerWithPrefix("/reports/analytics");
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = InsightsSchema.parse(input || {});
    const months = v.months ?? 12;
    const to = new Date();
    const from = new Date(to);
    from.setMonth(from.getMonth() - months);

    const orders = await prisma.order.findMany({
      where: {
        status: { in: [OrderStatus.PAID, OrderStatus.DISPATCHED, OrderStatus.DELIVERED] },
        createdAt: { gte: from, lte: to },
      },
      select: {
        createdAt: true,
        totalAmount: true,
        deliveryType: true,
        deliveryName: true,
        items: { select: { quantity: true, unitPrice: true, product: { select: { brand: true } } } },
      },
      take: 5000,
    });

    const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthly = new Map<string, { revenue: number; orders: number }>();
    const brand = new Map<string, { units: number; revenue: number }>();
    const delivery = new Map<string, number>();

    for (const o of orders) {
      const mk = monthKey(o.createdAt);
      const mPrev = monthly.get(mk) || { revenue: 0, orders: 0 };
      mPrev.revenue += Number(o.totalAmount || 0);
      mPrev.orders += 1;
      monthly.set(mk, mPrev);

      const dKey = o.deliveryName || o.deliveryType || "—";
      delivery.set(dKey, (delivery.get(dKey) || 0) + 1);

      for (const it of o.items || []) {
        const b = it.product?.brand || "—";
        const qty = Math.max(1, Number(it.quantity || 1));
        const rev = Number(it.unitPrice || 0) * qty;
        const bPrev = brand.get(b) || { units: 0, revenue: 0 };
        bPrev.units += qty;
        bPrev.revenue += rev;
        brand.set(b, bPrev);
      }
    }

    const monthlySeries = Array.from(monthly.entries())
      .map(([month, v2]) => ({ month, revenue: v2.revenue, orders: v2.orders }))
      .sort((a, b) => (a.month < b.month ? -1 : 1));

    const topBrands = Array.from(brand.entries())
      .map(([brandName, v2]) => ({ brand: brandName, ...v2 }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    const deliveryMix = Array.from(delivery.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      success: true as const,
      data: {
        range: { from: from.toISOString(), to: to.toISOString(), months },
        monthlySeries,
        topBrands,
        deliveryMix,
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load insights" };
  }
}

const InventoryReportSchema = z.object({
  includeInactive: z.boolean().optional(),
});

export async function getInventoryReport(input?: z.infer<typeof InventoryReportSchema>) {
  try {
    const s = await requireManagerWithPrefix("/reports/inventory");
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = InventoryReportSchema.parse(input || {});
    const rows = await prisma.product.findMany({
      where: v.includeInactive ? {} : { isActive: true },
      select: { status: true, quantity: true, price: true },
      take: 5000,
      orderBy: { createdAt: "desc" },
    });

    const byStatus = new Map<string, { qty: number; value: number }>();
    for (const r of rows) {
      const k = String(r.status);
      const prev = byStatus.get(k) || { qty: 0, value: 0 };
      const qty = Number(r.quantity || 1);
      prev.qty += qty;
      prev.value += Number(r.price || 0) * qty;
      byStatus.set(k, prev);
    }

    const totals = Array.from(byStatus.entries())
      .map(([status, v2]) => ({ status, qty: v2.qty, value: v2.value }))
      .sort((a, b) => b.qty - a.qty);

    return { success: true as const, data: { totals } };
  } catch {
    return { success: false as const, error: "Failed to load inventory report" };
  }
}

const BatchesReportSchema = z.object({
  take: z.number().int().positive().max(200).optional(),
});

export async function getBatchesReport(input?: z.infer<typeof BatchesReportSchema>) {
  try {
    const s = await requireManagerWithPrefix("/reports/batches");
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = BatchesReportSchema.parse(input || {});
    const take = v.take ?? 50;

    const batches = await prisma.batch.findMany({
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        code: true,
        name: true,
        origin: true,
        eta: true,
        shippingCostGhs: true,
        createdAt: true,
        products: { select: { quantity: true, status: true, price: true } },
      },
    });

    const rows = batches.map((b) => {
      const totalQty = b.products.reduce((s2, p) => s2 + Number(p.quantity || 1), 0);
      const inTransitQty = b.products.filter((p) => p.status === "IN_TRANSIT").reduce((s2, p) => s2 + Number(p.quantity || 1), 0);
      const hubQty = b.products.filter((p) => p.status === "GHANA_HUB").reduce((s2, p) => s2 + Number(p.quantity || 1), 0);
      const soldQty = b.products.filter((p) => p.status === "SOLD").reduce((s2, p) => s2 + Number(p.quantity || 1), 0);
      const retailValue = b.products.reduce((s2, p) => s2 + Number(p.price || 0) * Number(p.quantity || 1), 0);
      return {
        id: b.id,
        code: b.code,
        name: b.name,
        origin: b.origin,
        eta: b.eta,
        createdAt: b.createdAt,
        shippingCostGhs: Number(b.shippingCostGhs || 0),
        totalQty,
        inTransitQty,
        hubQty,
        soldQty,
        retailValue,
      };
    });

    const shippingTotal = rows.reduce((s2, r) => s2 + Number(r.shippingCostGhs || 0), 0);
    return { success: true as const, data: { shippingTotal, rows } };
  } catch {
    return { success: false as const, error: "Failed to load batches report" };
  }
}

const OrdersReportSchema = z.object({
  days: z.number().int().positive().max(365).optional(),
});

export async function getOrdersReport(input?: z.infer<typeof OrdersReportSchema>) {
  try {
    const s = await requireManagerWithPrefix("/reports/orders");
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = OrdersReportSchema.parse(input || {});
    const days = v.days ?? 30;
    const to = new Date();
    const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);

    const orders = await prisma.order.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: { status: true, totalAmount: true, deliveryFee: true, deliveryType: true },
      take: 5000,
      orderBy: { createdAt: "desc" },
    });

    const byStatus = new Map<string, { count: number; revenue: number }>();
    const byDeliveryType = new Map<string, { count: number; revenue: number }>();
    let revenue = 0;
    let deliveryFees = 0;

    for (const o of orders) {
      revenue += Number(o.totalAmount || 0);
      deliveryFees += Number(o.deliveryFee || 0);

      const ks = String(o.status);
      const sPrev = byStatus.get(ks) || { count: 0, revenue: 0 };
      sPrev.count += 1;
      sPrev.revenue += Number(o.totalAmount || 0);
      byStatus.set(ks, sPrev);

      const kd = String(o.deliveryType || "—");
      const dPrev = byDeliveryType.get(kd) || { count: 0, revenue: 0 };
      dPrev.count += 1;
      dPrev.revenue += Number(o.totalAmount || 0);
      byDeliveryType.set(kd, dPrev);
    }

    return {
      success: true as const,
      data: {
        range: { from: from.toISOString(), to: to.toISOString(), days },
        totals: { orders: orders.length, revenue, deliveryFees },
        byStatus: Array.from(byStatus.entries()).map(([status, v2]) => ({ status, ...v2 })),
        byDeliveryType: Array.from(byDeliveryType.entries()).map(([deliveryType, v2]) => ({ deliveryType, ...v2 })),
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load orders report" };
  }
}

const OrdersTableSchema = z.object({
  page: z.number().int().positive().optional(),
  take: z.number().int().positive().max(200).optional(),
  q: z.string().optional(),
  status: z.nativeEnum(OrderStatus).optional(),
  deliveryType: z.nativeEnum(DeliveryType).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  minAmount: z.number().nonnegative().optional(),
  maxAmount: z.number().nonnegative().optional(),
});

export async function listOrdersReportRows(input?: z.infer<typeof OrdersTableSchema>) {
  try {
    const s = await requireManagerWithPrefix("/reports/orders");
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = OrdersTableSchema.parse(input || {});
    const take = Math.max(1, Math.min(200, Number(v.take ?? 50)));
    const page = Math.max(1, Number(v.page ?? 1));
    const skip = (page - 1) * take;

    const q = (v.q || "").trim();
    const from = v.from ? new Date(v.from) : null;
    const to = v.to ? new Date(v.to) : null;

    const where: any = {
      ...(v.status ? { status: v.status } : {}),
      ...(v.deliveryType ? { deliveryType: v.deliveryType } : {}),
      ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      ...(v.minAmount != null || v.maxAmount != null
        ? { totalAmount: { ...(v.minAmount != null ? { gte: v.minAmount } : {}), ...(v.maxAmount != null ? { lte: v.maxAmount } : {}) } }
        : {}),
      ...(q
        ? {
            OR: [
              { id: { contains: q } },
              { paymentId: { contains: q } },
              { deliveryName: { contains: q } },
              { deliveryAddress: { contains: q } },
              { customer: { is: { name: { contains: q } } } },
              { customer: { is: { email: { contains: q } } } },
              { customer: { is: { phone: { contains: q } } } },
              { items: { some: { product: { is: { name: { contains: q } } } } } },
              { items: { some: { product: { is: { identifier: { contains: q } } } } } },
              { items: { some: { product: { is: { brand: { contains: q } } } } } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          createdAt: true,
          status: true,
          totalAmount: true,
          deliveryFee: true,
          deliveryType: true,
          deliveryName: true,
          paymentId: true,
          customer: { select: { id: true, name: true, email: true, phone: true } },
          items: { select: { quantity: true, unitPrice: true, product: { select: { name: true } } } },
          events: { where: { key: "pos_meta" }, select: { desc: true } },
        },
      }),
      prisma.order.count({ where }),
    ]);

    const data = rows.map((o) => {
      const qty = (o.items || []).reduce((s2, it) => s2 + Math.max(1, Number(it.quantity || 1)), 0);
      const first = o.items?.[0]?.product?.name || "—";
      const more = Math.max(0, (o.items?.length || 0) - 1);
      const itemsText = more > 0 ? `${first} +${more}` : first;
      let soldBy: string | null = null;
      const metaRaw = o.events?.[0]?.desc;
      if (metaRaw) {
        try {
          const j = JSON.parse(metaRaw);
          soldBy = j?.cashierName ? String(j.cashierName) : null;
        } catch {}
      }
      return {
        id: o.id,
        createdAt: o.createdAt,
        status: o.status,
        totalAmount: o.totalAmount,
        deliveryFee: o.deliveryFee,
        deliveryType: o.deliveryType,
        deliveryName: o.deliveryName,
        paymentId: o.paymentId,
        buyer: { id: o.customer.id, name: o.customer.name, email: o.customer.email, phone: o.customer.phone },
        soldBy: soldBy || "Online",
        qty,
        itemsText,
      };
    });

    return { success: true as const, data, total, page, take };
  } catch {
    return { success: false as const, error: "Failed to load orders table" };
  }
}
