"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus } from "@prisma/client";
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

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

const CreateBatchSchema = z.object({
  name: z.string().optional(),
  origin: z.string().optional(),
  eta: z.date().optional(),
  expectedCount: z.number().int().positive().optional(),
});

const UpdateBatchSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  origin: z.string().optional(),
  eta: z.date().optional(),
  expectedCount: z.number().int().positive().optional(),
  shippingCostGhs: z.number().nonnegative().optional(),
});

const BatchUpdateSchema = z.object({
  batchId: z.string().min(1),
  productIds: z.array(z.string().min(1)).min(1),
  status: z.nativeEnum(InventoryStatus),
  location: z.string().optional(),
});

function makeBatchCode() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `CN-${y}${m}${day}-${rand}`;
}

export async function createBatch(input: z.infer<typeof CreateBatchSchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validated = CreateBatchSchema.parse(input);
    const code = makeBatchCode();

    const batch = await prisma.batch.create({
      data: {
        code,
        name: validated.name,
        origin: validated.origin,
        eta: validated.eta,
        expectedCount: validated.expectedCount,
      },
    });

    return { success: true as const, data: batch };
  } catch (error) {
    return { success: false as const, error: "Failed to create batch" };
  }
}

export async function listBatches(input?: { page?: number; take?: number }) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };
    const role = (s.user as any)?.role as string | undefined;

    const take = Math.max(1, Math.min(100, Number(input?.take || 25)));
    const page = Math.max(1, Number(input?.page || 1));
    const skip = (page - 1) * take;

    const batchWhere: any =
      role !== "MANAGER"
        ? {
            products: {
              some: {
                status: { in: [InventoryStatus.IN_TRANSIT, InventoryStatus.GHANA_HUB] },
              },
            },
          }
        : {};

    const total = await prisma.batch.count({ where: batchWhere });
    const batches = await prisma.batch.findMany({
      where: batchWhere,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { products: true } },
      },
      take,
      skip,
    });

    const ids = batches.map((b) => b.id);
    const productWhere: any = {
      batchId: { in: ids },
      ...(role !== "MANAGER" ? { status: { not: InventoryStatus.CHINA_WAREHOUSE } } : {}),
    };
    const sums = await prisma.product.groupBy({
      by: ["batchId"],
      where: productWhere,
      _sum: { quantity: true },
    });
    const statusSums = await prisma.product.groupBy({
      by: ["batchId", "status"],
      where: productWhere,
      _sum: { quantity: true },
    });
    const dateAgg = await prisma.product.groupBy({
      by: ["batchId"],
      where: productWhere,
      _min: { inTransitAt: true, receivedAt: true },
    });

    const sumMap = new Map<string, number>();
    for (const s of sums) {
      if (!s.batchId) continue;
      sumMap.set(s.batchId, s._sum.quantity || 0);
    }

    const statusMap = new Map<string, Partial<Record<InventoryStatus, number>>>();
    for (const s of statusSums) {
      if (!s.batchId) continue;
      const prev = statusMap.get(s.batchId) ?? {};
      prev[s.status] = s._sum.quantity || 0;
      statusMap.set(s.batchId, prev);
    }

    const dateMap = new Map<string, { inTransitAt: any; receivedAt: any }>();
    for (const r of dateAgg as any[]) {
      if (!r.batchId) continue;
      dateMap.set(String(r.batchId), { inTransitAt: r._min?.inTransitAt || null, receivedAt: r._min?.receivedAt || null });
    }

    const data = batches.map((b: any) => ({
      ...b,
      _count: { products: sumMap.get(b.id) ?? b._count?.products ?? 0 },
      statusSums: statusMap.get(b.id) ?? {},
      inTransitAt: dateMap.get(b.id)?.inTransitAt ?? null,
      receivedAt: dateMap.get(b.id)?.receivedAt ?? null,
    }));

    return { success: true as const, data, total, page, take };
  } catch (error) {
    return { success: false as const, error: "Failed to load batches" };
  }
}

export async function listInflowBatches() {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const batches = await prisma.batch.findMany({
      where: {
        products: {
          every: { status: InventoryStatus.CHINA_WAREHOUSE },
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { products: true } },
      },
      take: 25,
    });

    const ids = batches.map((b) => b.id);
    const sums = await prisma.product.groupBy({
      by: ["batchId"],
      where: { batchId: { in: ids } },
      _sum: { quantity: true },
    });

    const sumMap = new Map<string, number>();
    for (const s of sums) {
      if (!s.batchId) continue;
      sumMap.set(s.batchId, s._sum.quantity || 0);
    }

    const data = batches.map((b: any) => ({
      ...b,
      _count: { products: sumMap.get(b.id) ?? b._count?.products ?? 0 },
    }));

    return { success: true as const, data };
  } catch {
    return { success: false as const, error: "Failed to load batches" };
  }
}

export async function updateBatch(input: z.infer<typeof UpdateBatchSchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validated = UpdateBatchSchema.parse(input);

    const batch = await prisma.batch.update({
      where: { id: validated.id },
      data: {
        ...(validated.name !== undefined ? { name: validated.name } : {}),
        ...(validated.origin !== undefined ? { origin: validated.origin } : {}),
        ...(validated.eta !== undefined ? { eta: validated.eta } : {}),
        ...(validated.expectedCount !== undefined ? { expectedCount: validated.expectedCount } : {}),
        ...(validated.shippingCostGhs !== undefined ? { shippingCostGhs: validated.shippingCostGhs } : {}),
      },
    });

    return { success: true as const, data: batch };
  } catch (error) {
    return { success: false as const, error: "Failed to update batch" };
  }
}

export async function deleteBatch(batchId: string) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    if (!batchId) return { success: false as const, error: "Invalid batch id" };

    await prisma.$transaction([
      prisma.product.updateMany({
        where: { batchId },
        data: { batchId: null },
      }),
      prisma.batch.delete({
        where: { id: batchId },
      }),
    ]);

    return { success: true as const };
  } catch (error) {
    return { success: false as const, error: "Failed to delete batch" };
  }
}

export async function updateBatchStatus(data: z.infer<typeof BatchUpdateSchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validatedData = BatchUpdateSchema.parse(data);
    const now = new Date();

    const updatedProducts = await prisma.product.updateMany({
      where: {
        id: { in: validatedData.productIds },
        batchId: validatedData.batchId,
      },
      data: {
        status: validatedData.status,
        location: validatedData.location,
      },
    });

    if (validatedData.status === InventoryStatus.IN_TRANSIT) {
      await prisma.product.updateMany({
        where: { id: { in: validatedData.productIds }, batchId: validatedData.batchId, inTransitAt: null, status: InventoryStatus.IN_TRANSIT },
        data: { inTransitAt: now },
      });
      await autoSetBatchPreordersStatus(validatedData.batchId, BatchPreorderStatus.IN_TRANSIT);
    }
    if (validatedData.status === InventoryStatus.GHANA_HUB) {
      await prisma.product.updateMany({
        where: { id: { in: validatedData.productIds }, batchId: validatedData.batchId, receivedAt: null, status: InventoryStatus.GHANA_HUB },
        data: { receivedAt: now },
      });
      await autoSetBatchPreordersStatus(validatedData.batchId, BatchPreorderStatus.RECEIVED);
    }

    return { success: true, data: updatedProducts };
  } catch (error) {
    return { success: false, error: "Failed to perform batch update" };
  }
}

const BulkBatchStatusSchema = z.object({
  batchId: z.string().min(1),
  fromStatus: z.nativeEnum(InventoryStatus).optional(),
  toStatus: z.nativeEnum(InventoryStatus),
  location: z.string().optional(),
});

export async function bulkUpdateBatchStatus(input: z.infer<typeof BulkBatchStatusSchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validated = BulkBatchStatusSchema.parse(input);
    const now = new Date();
    const updated = await prisma.product.updateMany({
      where: {
        batchId: validated.batchId,
        ...(validated.fromStatus ? { status: validated.fromStatus } : {}),
      },
      data: {
        status: validated.toStatus,
        location: validated.location,
      },
    });

    if (validated.toStatus === InventoryStatus.IN_TRANSIT) {
      await prisma.product.updateMany({
        where: { batchId: validated.batchId, inTransitAt: null, status: InventoryStatus.IN_TRANSIT },
        data: { inTransitAt: now },
      });
      await autoSetBatchPreordersStatus(validated.batchId, BatchPreorderStatus.IN_TRANSIT);
    }
    if (validated.toStatus === InventoryStatus.GHANA_HUB) {
      await prisma.product.updateMany({
        where: { batchId: validated.batchId, receivedAt: null, status: InventoryStatus.GHANA_HUB },
        data: { receivedAt: now },
      });
      await autoSetBatchPreordersStatus(validated.batchId, BatchPreorderStatus.RECEIVED);
    }
    return { success: true as const, data: { count: updated.count } };
  } catch {
    return { success: false as const, error: "Failed to update batch items" };
  }
}

export async function getBatchDetails(batchId: string) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };
    const role = (s.user as any)?.role as string | undefined;

    const productWhere = role !== "MANAGER" ? { status: { not: InventoryStatus.CHINA_WAREHOUSE } } : {};
    const productSelect: any = {
      id: true,
      name: true,
      brand: true,
      category: true,
      specs: true,
      storage: true,
      ram: true,
      price: true,
      quantity: true,
      grade: true,
      identifier: true,
      status: true,
      inTransitAt: true,
      receivedAt: true,
      location: true,
      image: true,
      images: true,
      isActive: true,
      batchId: true,
      createdAt: true,
      updatedAt: true,
      ...(role === "MANAGER" ? { purchaseCny: true, fxRateCnyToGhs: true } : {}),
    };

    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: {
        products: {
          where: productWhere as any,
          orderBy: { createdAt: "desc" },
          select: productSelect,
        },
      },
    });

    if (!batch) {
      return { success: false as const, error: "Batch not found" };
    }

    return { success: true as const, data: batch };
  } catch (error) {
    return { success: false as const, error: "Batch not found" };
  }
}
