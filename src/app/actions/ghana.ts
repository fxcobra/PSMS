"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus, OrderStatus } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { autoSetBatchPreordersStatus } from "@/app/actions/batchPreorders";
import { BatchPreorderStatus } from "@prisma/client";

async function requireStaff() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT")) return null;
  return session;
}

function buildBatchSearchWhere(q?: string) {
  const query = (q || "").trim();
  if (!query) return {};
  return {
    OR: [
      { code: { contains: query } },
      { name: { contains: query } },
      { origin: { contains: query } },
    ],
  };
}

function groupDeviceLines(products: any[], statuses: InventoryStatus[]) {
  const map = new Map<string, number>();
  for (const p of products) {
    if (!statuses.includes(p.status)) continue;
    if (p.status === InventoryStatus.CHINA_WAREHOUSE) continue;
    const qty = Number(p.quantity || 1);
    const label = [p.name, p.storage, p.ram, p.grade].filter(Boolean).join(" • ");
    map.set(label, (map.get(label) || 0) + qty);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, qty]) => ({ label, qty }));
}

export async function listIncomingBatches(opts?: { q?: string }) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const batches = await prisma.batch.findMany({
      where: {
        ...buildBatchSearchWhere(opts?.q),
        products: { some: { status: InventoryStatus.IN_TRANSIT } },
      } as any,
      orderBy: { createdAt: "desc" },
      include: {
        products: {
          select: { name: true, storage: true, ram: true, grade: true, quantity: true, status: true, inTransitAt: true },
        },
      },
      take: 25,
    });

    const data = batches
      .map((b: any) => {
        const totalQty = b.products.reduce((sum: number, p: any) => sum + (p.quantity || 1), 0);
        const inTransitQty = b.products
          .filter((p: any) => p.status === InventoryStatus.IN_TRANSIT)
          .reduce((sum: number, p: any) => sum + (p.quantity || 1), 0);
        const devices = groupDeviceLines(b.products, [InventoryStatus.IN_TRANSIT]).slice(0, 6);
        const inTransitAt = b.products
          .map((p: any) => p.inTransitAt)
          .filter(Boolean)
          .map((d: any) => new Date(d))
          .sort((a: Date, b2: Date) => a.getTime() - b2.getTime())[0];
        return {
          id: b.id,
          code: b.code,
          name: b.name ?? null,
          origin: b.origin ?? null,
          eta: b.eta ?? null,
          expectedCount: b.expectedCount ?? null,
          totalQty,
          inTransitQty,
          devices,
          inTransitAt: inTransitAt || null,
        };
      })
      .filter((b: any) => b.inTransitQty > 0);

    return { success: true as const, data };
  } catch {
    return { success: false as const, error: "Failed to load incoming batches" };
  }
}

export async function listBatchHistory(opts: { page?: number; take?: number; q?: string; filter?: "all" | "incoming" | "received" | "sold" }) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const { page = 1, take = 20 } = opts;
    const skip = (page - 1) * take;
    const where: any = {
      ...buildBatchSearchWhere(opts.q),
      ...(opts.filter === "incoming" ? { products: { some: { status: InventoryStatus.IN_TRANSIT } } } : {}),
      ...(opts.filter === "received" ? { products: { some: { status: InventoryStatus.GHANA_HUB } } } : {}),
      ...(opts.filter === "sold" ? { products: { some: { status: InventoryStatus.SOLD } } } : {}),
    };

    const [batches, total] = await Promise.all([
      prisma.batch.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: { products: { select: { name: true, storage: true, ram: true, grade: true, quantity: true, status: true, price: true, inTransitAt: true, receivedAt: true } } },
        skip,
        take,
      }),
      prisma.batch.count({ where }),
    ]);

    const data = batches.map((b) => {
      const totalQty = b.products.reduce((sum, p) => sum + (p.quantity || 1), 0);
      const inTransitQty = b.products
        .filter((p) => p.status === InventoryStatus.IN_TRANSIT)
        .reduce((sum, p) => sum + (p.quantity || 1), 0);
      const ghanaQty = b.products
        .filter((p) => p.status === InventoryStatus.GHANA_HUB)
        .reduce((sum, p) => sum + (p.quantity || 1), 0);
      const soldQty = b.products
        .filter((p) => p.status === InventoryStatus.SOLD)
        .reduce((sum, p) => sum + (p.quantity || 1), 0);
      
      const totalValue = b.products.reduce((sum, p) => sum + (p.price * (p.quantity || 1)), 0);
      const devices = groupDeviceLines(b.products, [InventoryStatus.IN_TRANSIT, InventoryStatus.GHANA_HUB]).slice(0, 3);
      const inTransitAt = b.products
        .map((p: any) => (p as any).inTransitAt)
        .filter(Boolean)
        .map((d: any) => new Date(d))
        .sort((a: Date, b2: Date) => a.getTime() - b2.getTime())[0];
      const receivedAt = b.products
        .map((p: any) => (p as any).receivedAt)
        .filter(Boolean)
        .map((d: any) => new Date(d))
        .sort((a: Date, b2: Date) => a.getTime() - b2.getTime())[0];

      return {
        id: b.id,
        code: b.code,
        name: b.name ?? null,
        origin: b.origin ?? null,
        eta: b.eta ?? null,
        createdAt: b.createdAt,
        expectedCount: b.expectedCount ?? null,
        totalQty,
        inTransitQty,
        ghanaQty,
        soldQty,
        totalValue,
        devices,
        inTransitAt: inTransitAt || null,
        receivedAt: receivedAt || null,
      };
    });

    return { success: true as const, data, total };
  } catch {
    return { success: false as const, error: "Failed to load batch history" };
  }
}

const MarkSchema = z.object({
  batchId: z.string().min(1),
  location: z.string().min(1),
});

export async function markBatchReceived(input: z.infer<typeof MarkSchema>) {
  try {
    const validated = MarkSchema.parse(input);
    const now = new Date();
    const updated = await prisma.product.updateMany({
      where: { batchId: validated.batchId, status: InventoryStatus.IN_TRANSIT },
      data: { status: InventoryStatus.GHANA_HUB, location: validated.location },
    });
    if (updated.count > 0) {
      await prisma.product.updateMany({
        where: { batchId: validated.batchId, status: InventoryStatus.GHANA_HUB, receivedAt: null },
        data: { receivedAt: now },
      });
      await autoSetBatchPreordersStatus(validated.batchId, BatchPreorderStatus.RECEIVED);
    }
    if (updated.count > 0) {
    }
    return { success: true as const, data: { count: updated.count } };
  } catch {
    return { success: false as const, error: "Failed to mark batch received" };
  }
}

export async function getGhanaHubOverview() {
  try {
    const inTransit = await prisma.product.findMany({
      where: { status: InventoryStatus.IN_TRANSIT },
      select: { quantity: true },
    });
    const hub = await prisma.product.findMany({
      where: { status: InventoryStatus.GHANA_HUB },
      select: { quantity: true, price: true },
    });

    const inTransitQty = inTransit.reduce((sum, p) => sum + (p.quantity || 1), 0);
    const hubQty = hub.reduce((sum, p) => sum + (p.quantity || 1), 0);
    const hubValueGhs = hub.reduce((sum, p) => sum + (p.price || 0) * (p.quantity || 1), 0);

    return {
      success: true as const,
      data: {
        inTransitQty,
        hubQty,
        hubValueGhs,
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load Ghana hub overview" };
  }
}
