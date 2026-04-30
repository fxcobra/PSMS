"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus } from "@prisma/client";
import { z } from "zod";

const UpdateProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).optional(),
  brand: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  specs: z.string().min(1).optional(),
  storage: z.string().optional(),
  ram: z.string().optional(),
  price: z.number().min(0).optional(),
  quantity: z.number().int().min(0).optional(),
  grade: z.string().min(1).optional(),
  identifier: z.string().optional(),
  status: z.nativeEnum(InventoryStatus).optional(),
  location: z.string().optional(),
  image: z.string().optional(),
  batchId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function updateProductAdmin(input: z.infer<typeof UpdateProductSchema>) {
  try {
    const v = UpdateProductSchema.parse(input);
    const updated = await prisma.product.update({
      where: { id: v.id },
      data: {
        ...(v.name !== undefined ? { name: v.name.trim() } : {}),
        ...(v.brand !== undefined ? { brand: v.brand.trim() } : {}),
        ...(v.category !== undefined ? { category: v.category.trim() } : {}),
        ...(v.specs !== undefined ? { specs: v.specs.trim() } : {}),
        ...(v.storage !== undefined ? { storage: v.storage.trim() || null } : {}),
        ...(v.ram !== undefined ? { ram: v.ram.trim() || null } : {}),
        ...(v.price !== undefined ? { price: v.price } : {}),
        ...(v.quantity !== undefined ? { quantity: v.quantity } : {}),
        ...(v.grade !== undefined ? { grade: v.grade.trim() } : {}),
        ...(v.identifier !== undefined ? { identifier: v.identifier.trim() || null } : {}),
        ...(v.status !== undefined ? { status: v.status } : {}),
        ...(v.location !== undefined ? { location: v.location.trim() || null } : {}),
        ...(v.image !== undefined ? { image: v.image.trim() || null } : {}),
        ...(v.batchId !== undefined ? { batchId: v.batchId } : {}),
        ...(v.isActive !== undefined ? { isActive: v.isActive } : {}),
      },
    });
    return { success: true as const, data: updated };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to update product";
    if (msg.toLowerCase().includes("unique")) {
      return { success: false as const, error: "Identifier/IMEI already exists" };
    }
    return { success: false as const, error: "Failed to update product" };
  }
}

export async function deleteProductAdmin(productId: string) {
  try {
    if (!productId) return { success: false as const, error: "Invalid product id" };

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { orderId: true },
    });
    if (!product) return { success: false as const, error: "Product not found" };
    if (product.orderId) return { success: false as const, error: "Cannot delete: product is attached to an order" };

    await prisma.product.delete({ where: { id: productId } });
    return { success: true as const };
  } catch {
    return { success: false as const, error: "Failed to delete product" };
  }
}
