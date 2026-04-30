"use server";

import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createBatchPreorder } from "@/app/actions/batchPreorders";

const ShowcaseUpsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  brand: z.string().min(1),
  category: z.string().min(1),
  specs: z.string().min(2),
  storage: z.string().trim().min(1),
  ram: z.string().trim().min(1),
  price: z.number().finite().optional(),
  grade: z.string().min(1),
  description: z.string().optional(),
  image: z.string().min(1).optional(),
  images: z.array(z.string().min(1)).max(10).optional(),
  isActive: z.boolean().optional(),
});

const MoveToBatchSchema = z.object({
  showcaseId: z.string().min(5),
  batchId: z.string().min(5),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(6).max(30),
  note: z.string().trim().max(2000).optional(),
  quantity: z.number().int().positive().max(500),
  unitPrice: z.number().nonnegative().max(1_000_000),
});

export async function listPreorderShowcasePublic(input?: { take?: number }) {
  try {
    const take = Math.max(1, Math.min(60, Number(input?.take || 24)));
    const items = await prisma.preorderShowcaseItem.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take,
    });
    return { success: true as const, data: items };
  } catch {
    return { success: false as const, error: "Failed to load preorders" };
  }
}

export async function getPreorderShowcaseItemPublic(input: { id: string }) {
  try {
    const id = String(input?.id || "").trim();
    if (!id) return { success: false as const, error: "Missing id" };
    const item = await prisma.preorderShowcaseItem.findFirst({
      where: { id, isActive: true },
    });
    if (!item) return { success: false as const, error: "Not found" };
    return { success: true as const, data: item };
  } catch {
    return { success: false as const, error: "Failed to load" };
  }
}

export async function listPreorderShowcaseAdmin(input?: { take?: number; includeInactive?: boolean }) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    if (!session?.user?.id || role !== "MANAGER") return { success: false as const, error: "Unauthorized" };

    const take = Math.max(1, Math.min(200, Number(input?.take || 100)));
    const items = await prisma.preorderShowcaseItem.findMany({
      where: input?.includeInactive ? {} : { isActive: true },
      orderBy: { createdAt: "desc" },
      take,
    });
    return { success: true as const, data: items };
  } catch {
    return { success: false as const, error: "Failed to load preorders" };
  }
}

export async function upsertPreorderShowcaseItem(input: z.infer<typeof ShowcaseUpsertSchema>) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    if (!session?.user?.id || role !== "MANAGER") return { success: false as const, error: "Unauthorized" };

    const v = ShowcaseUpsertSchema.parse(input);
    const images = Array.isArray(v.images) ? v.images : undefined;
    const image = v.image || (images && images[0]) || undefined;
    const cleanStorage = v.storage.trim();
    const cleanRam = v.ram.trim();
    const cleanDesc = (v.description || "").trim() || undefined;

    const data = {
      name: v.name.trim(),
      brand: v.brand.trim(),
      category: v.category.trim(),
      specs: v.specs.trim(),
      storage: cleanStorage,
      ram: cleanRam,
      price: v.price != null ? Number(v.price) : null,
      grade: v.grade.trim(),
      description: cleanDesc,
      image,
      images: images && images.length ? (images as any) : null,
      isActive: v.isActive ?? true,
    };

    const saved = v.id
      ? await prisma.preorderShowcaseItem.update({ where: { id: v.id }, data })
      : await prisma.preorderShowcaseItem.create({ data });

    return { success: true as const, data: saved };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to save" };
  }
}

export async function deletePreorderShowcaseItem(input: { id: string }) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    if (!session?.user?.id || role !== "MANAGER") return { success: false as const, error: "Unauthorized" };

    const id = String(input?.id || "").trim();
    if (!id) return { success: false as const, error: "Missing id" };

    await prisma.preorderShowcaseItem.delete({ where: { id } });
    return { success: true as const };
  } catch {
    return { success: false as const, error: "Failed to delete" };
  }
}

export async function movePreorderShowcaseToBatch(input: z.infer<typeof MoveToBatchSchema>) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    if (!session?.user?.id || role !== "MANAGER") return { success: false as const, error: "Unauthorized" };

    const v = MoveToBatchSchema.parse(input);
    const item = await prisma.preorderShowcaseItem.findUnique({ where: { id: v.showcaseId } });
    if (!item) return { success: false as const, error: "Preorder showcase item not found" };

    const name = String(item.name || "").trim();
    if (!name) return { success: false as const, error: "Invalid preorder item name" };

    const created = await createBatchPreorder({
      batchId: v.batchId,
      customerName: v.customerName,
      customerPhone: v.customerPhone,
      note: v.note?.trim() ? v.note.trim() : undefined,
      items: [{ name, quantity: v.quantity, unitPrice: v.unitPrice }],
    });
    if (!created.success) return created as any;

    await prisma.preorderShowcaseItem.delete({ where: { id: v.showcaseId } });
    return { success: true as const, data: created.data };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to move preorder" };
  }
}
