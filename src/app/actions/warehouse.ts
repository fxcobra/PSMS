"use server";

import { prisma } from "@/lib/prisma";
import { z } from "zod";

export async function listWarehouses(input?: { includeInactive?: boolean }) {
  try {
    const includeInactive = Boolean(input?.includeInactive);
    let items = await prisma.warehouse.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
    if (items.length === 0) {
      await prisma.warehouse.createMany({
        data: [{ name: "China Warehouse" }, { name: "Shenzhen, China" }, { name: "Kumasi Hub" }],
        skipDuplicates: true,
      });
      items = await prisma.warehouse.findMany({
        where: includeInactive ? {} : { isActive: true },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
      });
    }
    return { success: true as const, data: items };
  } catch {
    return { success: false as const, error: "Failed to load warehouses" };
  }
}

const WarehouseCreateSchema = z.object({
  name: z.string().min(1),
  isActive: z.boolean().optional(),
});

export async function createWarehouse(input: z.infer<typeof WarehouseCreateSchema>) {
  try {
    const v = WarehouseCreateSchema.parse(input);
    const created = await prisma.warehouse.create({
      data: { name: v.name.trim(), isActive: v.isActive ?? true },
    });
    return { success: true as const, data: created };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.toLowerCase().includes("unique")) {
      return { success: false as const, error: "Warehouse name already exists" };
    }
    return { success: false as const, error: "Failed to create warehouse" };
  }
}

const WarehouseUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
});

export async function updateWarehouse(input: z.infer<typeof WarehouseUpdateSchema>) {
  try {
    const v = WarehouseUpdateSchema.parse(input);
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.warehouse.findUnique({ where: { id: v.id }, select: { id: true, name: true } });
      if (!existing) throw new Error("Warehouse not found");

      const nextName = v.name !== undefined ? v.name.trim() : undefined;

      const w = await tx.warehouse.update({
        where: { id: v.id },
        data: {
          ...(nextName !== undefined ? { name: nextName } : {}),
          ...(v.isActive !== undefined ? { isActive: v.isActive } : {}),
        },
      });

      if (nextName && nextName !== existing.name) {
        await tx.product.updateMany({
          where: { location: existing.name },
          data: { location: nextName },
        });
      }

      return w;
    });

    return { success: true as const, data: updated };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.toLowerCase().includes("unique")) {
      return { success: false as const, error: "Warehouse name already exists" };
    }
    return { success: false as const, error: "Failed to update warehouse" };
  }
}

export async function deleteWarehouse(id: string) {
  try {
    if (!id) return { success: false as const, error: "Invalid id" };
    await prisma.warehouse.delete({ where: { id } });
    return { success: true as const };
  } catch {
    return { success: false as const, error: "Failed to delete warehouse" };
  }
}
