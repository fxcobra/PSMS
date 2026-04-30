"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { BatchPreorderStatus } from "@prisma/client";
import { z } from "zod";
import { renderAndSendTemplate } from "@/app/actions/sms";

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

async function requireStaff() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT")) return null;
  return session;
}

function makePreorderCode() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `PO-${y}${m}${day}-${rand}`;
}

function templateKeyForStatus(s: BatchPreorderStatus) {
  return `batch_preorder_${String(s).toLowerCase()}`;
}

function fmtMoney(v: any) {
  const n = Number(v || 0);
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

const CreateSchema = z.object({
  batchId: z.string().min(5),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(6).max(30),
  note: z.string().trim().max(2000).optional(),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(191),
        quantity: z.number().int().positive().max(500),
        unitPrice: z.number().nonnegative().max(1_000_000),
      })
    )
    .min(1)
    .max(50),
});

const DeleteSchema = z.object({
  orderId: z.string().min(5),
});

export async function listBatchPreorders(batchId: string) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const orders = await prisma.batchPreorderOrder.findMany({
      where: { batchId },
      orderBy: { createdAt: "desc" },
      include: { items: { orderBy: { createdAt: "asc" } }, batch: { select: { id: true, code: true } } },
    });
    return { success: true as const, data: orders };
  } catch {
    return { success: false as const, error: "Failed to load preorders" };
  }
}

const ListAllSchema = z.object({
  page: z.number().int().positive().optional(),
  take: z.number().int().positive().max(200).optional(),
  q: z.string().optional(),
  status: z.nativeEnum(BatchPreorderStatus).optional(),
  batchId: z.string().optional(),
});

export async function listAllBatchPreorders(input?: z.infer<typeof ListAllSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = ListAllSchema.parse(input || {});
    const take = Math.max(1, Math.min(200, Number(v.take ?? 50)));
    const page = Math.max(1, Number(v.page ?? 1));
    const skip = (page - 1) * take;
    const q = (v.q || "").trim();

    const where: any = {
      ...(v.status ? { status: v.status } : {}),
      ...(v.batchId ? { batchId: v.batchId } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q } },
              { customerName: { contains: q } },
              { customerPhone: { contains: q } },
              { batch: { is: { code: { contains: q } } } },
              { items: { some: { name: { contains: q } } } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.batchPreorderOrder.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: { items: true, batch: { select: { id: true, code: true } } },
      }),
      prisma.batchPreorderOrder.count({ where }),
    ]);

    const data = rows.map((o) => {
      const totalQty = (o.items || []).reduce((s2, it) => s2 + Math.max(1, Number(it.quantity || 1)), 0);
      const totalAmount = (o.items || []).reduce((s2, it) => s2 + Math.max(1, Number(it.quantity || 1)) * Number(it.unitPrice || 0), 0);
      return {
        id: o.id,
        code: o.code,
        batchId: o.batchId,
        batchCode: (o as any).batch?.code || "",
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        status: o.status,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
        totalQty,
        totalAmount,
        items: o.items,
      };
    });

    return { success: true as const, data, total, page, take };
  } catch {
    return { success: false as const, error: "Failed to load preorders" };
  }
}

export async function listBatchPreordersForBatch(batchId: string) {
  const s = await requireStaff();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const orders = await prisma.batchPreorderOrder.findMany({
      where: { batchId },
      orderBy: { createdAt: "desc" },
      include: { items: { orderBy: { createdAt: "asc" } }, batch: { select: { id: true, code: true } } },
    });
    return { success: true as const, data: orders };
  } catch {
    return { success: false as const, error: "Failed to load preorders" };
  }
}

async function batchLinkedStatus(batchId: string) {
  const hasReceived = await prisma.product.findFirst({ where: { batchId, status: "GHANA_HUB" as any }, select: { id: true } });
  if (hasReceived) return BatchPreorderStatus.RECEIVED;
  const hasTransit = await prisma.product.findFirst({ where: { batchId, status: "IN_TRANSIT" as any }, select: { id: true } });
  if (hasTransit) return BatchPreorderStatus.IN_TRANSIT;
  return BatchPreorderStatus.CREATED;
}

export async function createBatchPreorder(input: z.infer<typeof CreateSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = CreateSchema.parse(input);
    const code = makePreorderCode();

    const created = await prisma.$transaction(async (tx) => {
      const batch = await tx.batch.findUnique({ where: { id: v.batchId }, select: { id: true, code: true } });
      if (!batch) throw new Error("Batch not found");
      const initialStatus = await batchLinkedStatus(v.batchId);
      if (initialStatus !== BatchPreorderStatus.CREATED) {
        throw new Error("Preorders can only be added while the batch is still in China (not in transit/received).");
      }

      const order = await tx.batchPreorderOrder.create({
        data: {
          code,
          batchId: v.batchId,
          customerName: v.customerName,
          customerPhone: v.customerPhone,
          status: initialStatus,
          note: v.note?.trim() ? v.note.trim() : null,
          items: {
            createMany: {
              data: v.items.map((it) => ({ name: it.name, quantity: it.quantity, unitPrice: it.unitPrice })),
            },
          },
        },
        include: { items: true },
      });

      return { order, batch };
    });

    await renderAndSendTemplate({
      to: created.order.customerPhone,
      templateKey: templateKeyForStatus(created.order.status),
      tags: {
        customerName: created.order.customerName,
        customerPhone: created.order.customerPhone,
        batchCode: created.batch.code,
        orderCode: created.order.code,
        status: created.order.status,
        items: created.order.items.map((it) => `${it.name} x${it.quantity}`).join(", "),
        amount: fmtMoney(created.order.items.reduce((s2, it) => s2 + Math.max(1, Number(it.quantity || 1)) * Number(it.unitPrice || 0), 0)),
      },
    });

    return { success: true as const, data: created.order };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to create preorder" };
  }
}

export async function deleteBatchPreorder(input: z.infer<typeof DeleteSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = DeleteSchema.parse(input);
    const order = await prisma.batchPreorderOrder.findUnique({
      where: { id: v.orderId },
      select: { id: true, status: true },
    });
    if (!order) return { success: false as const, error: "Preorder not found" };
    if (order.status !== BatchPreorderStatus.CREATED && order.status !== BatchPreorderStatus.CANCELLED) {
      return { success: false as const, error: "Only CREATED or CANCELLED preorders can be removed" };
    }

    await prisma.batchPreorderOrder.delete({ where: { id: v.orderId } });
    return { success: true as const };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to remove preorder" };
  }
}

const UpdateStatusSchema = z.object({
  orderId: z.string().min(5),
  status: z.nativeEnum(BatchPreorderStatus),
});

export async function updateBatchPreorderStatus(input: z.infer<typeof UpdateStatusSchema>) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT")) return { success: false as const, error: "Unauthorized" };
  try {
    const v = UpdateStatusSchema.parse(input);
    if (v.status === BatchPreorderStatus.IN_TRANSIT || v.status === BatchPreorderStatus.RECEIVED) {
      return { success: false as const, error: "Status is batch-controlled" };
    }
    if (role !== "AGENT") {
      return { success: false as const, error: "Only sales agents can change this status" };
    }
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.batchPreorderOrder.findUnique({
        where: { id: v.orderId },
        include: { items: true, batch: { select: { id: true, code: true } } },
      });
      if (!current) throw new Error("Preorder not found");
      if (current.status === v.status) return current;
      if (v.status === BatchPreorderStatus.READY && current.status !== BatchPreorderStatus.RECEIVED) {
        throw new Error("Preorder must be RECEIVED before marking READY");
      }
      if (v.status === BatchPreorderStatus.DELIVERED && current.status !== BatchPreorderStatus.READY) {
        throw new Error("Preorder must be READY before marking DELIVERED");
      }
      const u = await tx.batchPreorderOrder.update({
        where: { id: v.orderId },
        data: { status: v.status },
        include: { items: true, batch: { select: { id: true, code: true } } },
      });
      return u;
    });

    const amount = fmtMoney((updated as any).items?.reduce((s2: number, it: any) => s2 + Math.max(1, Number(it.quantity || 1)) * Number(it.unitPrice || 0), 0));
    const sms = await renderAndSendTemplate({
      to: updated.customerPhone,
      templateKey: templateKeyForStatus(updated.status),
      tags: {
        customerName: updated.customerName,
        customerPhone: updated.customerPhone,
        batchCode: (updated as any).batch?.code || "",
        orderCode: updated.code,
        status: updated.status,
        items: (updated as any).items?.map((it: any) => `${it.name} x${it.quantity}`).join(", ") || "",
        amount,
      },
    });

    return { success: true as const, data: updated, sms };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to update status" };
  }
}

export async function autoSetBatchPreordersStatus(batchId: string, status: BatchPreorderStatus) {
  try {
    const orders = await prisma.batchPreorderOrder.findMany({
      where: {
        batchId,
        status: {
          in:
            status === BatchPreorderStatus.IN_TRANSIT
              ? [BatchPreorderStatus.CREATED]
              : status === BatchPreorderStatus.RECEIVED
                ? [BatchPreorderStatus.CREATED, BatchPreorderStatus.IN_TRANSIT]
                : [],
        },
      } as any,
      include: { items: true, batch: { select: { code: true } } },
    });

    for (const o of orders) {
      const updated = await prisma.batchPreorderOrder.update({ where: { id: o.id }, data: { status } });
      const amount = fmtMoney((o as any).items?.reduce((s2: number, it: any) => s2 + Math.max(1, Number(it.quantity || 1)) * Number(it.unitPrice || 0), 0));
      await renderAndSendTemplate({
        to: o.customerPhone,
        templateKey: templateKeyForStatus(status),
        tags: {
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          batchCode: (o as any).batch?.code || "",
          orderCode: o.code,
          status: String(status),
          items: (o as any).items?.map((it: any) => `${it.name} x${it.quantity}`).join(", ") || "",
          amount,
        },
      });
      void updated;
    }
  } catch {}
}
