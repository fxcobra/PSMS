"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function requireStaff() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT")) return null;
  return session;
}

const RmaUpdateSchema = z.object({
  productId: z.string().min(1),
  status: z.nativeEnum(InventoryStatus),
  location: z.string().optional(),
});

export async function updateRmaStatus(data: z.infer<typeof RmaUpdateSchema>) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validatedData = RmaUpdateSchema.parse(data);

    const updatedProduct = await prisma.product.update({
      where: { id: validatedData.productId },
      data: {
        status: validatedData.status,
        location: validatedData.location,
      },
    });

    return { success: true, data: updatedProduct };
  } catch (error) {
    return { success: false, error: "Failed to update RMA status" };
  }
}

export async function getRmaItems() {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const rmaItems = await prisma.product.findMany({
      where: {
        status: InventoryStatus.RMA,
      },
      orderBy: { updatedAt: "desc" },
    });

    const recentReturnEvents = await prisma.orderEvent.findMany({
      where: { key: { startsWith: "pos_return:" } },
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: { id: true, orderId: true, key: true, desc: true, createdAt: true },
    });

    const latestByProductId = new Map<
      string,
      { orderId: string; createdAt: Date; qty: number; reason: string; paymentMethod: string; cashierName: string | null }
    >();

    for (const e of recentReturnEvents) {
      if (!e?.desc) continue;
      try {
        const j = JSON.parse(e.desc);
        const productId = typeof j?.productId === "string" ? j.productId : "";
        if (!productId) continue;
        if (latestByProductId.has(productId)) continue;
        latestByProductId.set(productId, {
          orderId: e.orderId,
          createdAt: e.createdAt,
          qty: Number(j?.qty || 0) || 0,
          reason: typeof j?.reason === "string" ? j.reason : "",
          paymentMethod: typeof j?.paymentMethod === "string" ? j.paymentMethod : "",
          cashierName: typeof j?.cashierName === "string" ? j.cashierName : null,
        });
      } catch {
      }
    }

    const enriched = (rmaItems as any[]).map((p) => {
      const info = latestByProductId.get(String(p.id));
      return info
        ? { ...p, returnInfo: { ...info } }
        : { ...p, returnInfo: null };
    });

    return { success: true, data: enriched };
  } catch (error) {
    return { success: false, error: "Failed to fetch RMA items" };
  }
}

export async function getReturnHistory(input?: { take?: number }) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const take = Math.max(1, Math.min(500, Number(input?.take || 200)));
    const events = await prisma.orderEvent.findMany({
      where: { key: { startsWith: "pos_return:" } },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        orderId: true,
        key: true,
        title: true,
        desc: true,
        createdAt: true,
        order: {
          select: {
            id: true,
            paymentId: true,
            customer: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    });

    const parsed = events.map((e) => {
      let productId: string | null = null;
      let qty: number | null = null;
      let paymentMethod: string | null = null;
      let reason: string | null = null;
      let cashierName: string | null = null;
      try {
        const j = e?.desc ? JSON.parse(e.desc) : null;
        if (j && typeof j === "object") {
          productId = typeof (j as any).productId === "string" ? (j as any).productId : null;
          qty = Number((j as any).qty || 0) || null;
          paymentMethod = typeof (j as any).paymentMethod === "string" ? (j as any).paymentMethod : null;
          reason = typeof (j as any).reason === "string" ? (j as any).reason : null;
          cashierName = typeof (j as any).cashierName === "string" ? (j as any).cashierName : null;
        }
      } catch {
      }
      return {
        id: e.id,
        createdAt: e.createdAt,
        orderId: e.orderId,
        paymentId: e.order?.paymentId || null,
        customer: e.order?.customer || null,
        productId,
        qty,
        paymentMethod,
        reason,
        cashierName,
      };
    });

    const productIds = Array.from(new Set(parsed.map((x) => x.productId).filter(Boolean) as string[]));
    const products = productIds.length
      ? await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, name: true, identifier: true, grade: true },
        })
      : [];
    const productById = new Map(products.map((p) => [p.id, p]));

    const enriched = parsed.map((x) => {
      const p = x.productId ? productById.get(x.productId) : null;
      return {
        ...x,
        product: p
          ? { id: p.id, name: p.name, identifier: p.identifier || null, grade: p.grade || null }
          : null,
      };
    });

    return { success: true as const, data: enriched };
  } catch {
    return { success: false as const, error: "Failed to fetch return history" };
  }
}
