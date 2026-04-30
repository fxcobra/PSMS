"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus } from "@prisma/client";
import { z } from "zod";
import { autoSetBatchPreordersStatus } from "@/app/actions/batchPreorders";
import { BatchPreorderStatus } from "@prisma/client";

const StatusUpdateSchema = z.object({
  productId: z.string().min(1),
  status: z.nativeEnum(InventoryStatus),
  location: z.string().optional(),
});

export async function updateProductStatus(data: z.infer<typeof StatusUpdateSchema>) {
  try {
    const validatedData = StatusUpdateSchema.parse(data);
    const now = new Date();

    const existing = await prisma.product.findUnique({
      where: { id: validatedData.productId },
      select: { status: true, inTransitAt: true, receivedAt: true, batchId: true },
    });
    if (!existing) return { success: false, error: "Product not found" };

    const updatedProduct = await prisma.product.update({
      where: { id: validatedData.productId },
      data: {
        status: validatedData.status,
        location: validatedData.location,
        ...(validatedData.status === InventoryStatus.IN_TRANSIT && !existing.inTransitAt ? { inTransitAt: now } : {}),
        ...(validatedData.status === InventoryStatus.GHANA_HUB && !existing.receivedAt ? { receivedAt: now } : {}),
      },
    });

    if (existing.batchId && validatedData.status === InventoryStatus.IN_TRANSIT) {
      await autoSetBatchPreordersStatus(existing.batchId, BatchPreorderStatus.IN_TRANSIT);
    }
    if (existing.batchId && validatedData.status === InventoryStatus.GHANA_HUB) {
      await autoSetBatchPreordersStatus(existing.batchId, BatchPreorderStatus.RECEIVED);
    }

    return { success: true, data: updatedProduct };
  } catch (error) {
    return { success: false, error: "Failed to update product status" };
  }
}

export async function bulkUpdateStatus(productIds: string[], status: InventoryStatus, location?: string) {
  try {
    const now = new Date();
    const updatedProducts = await prisma.product.updateMany({
      where: {
        id: { in: productIds },
      },
      data: {
        status,
        location,
        ...(status === InventoryStatus.IN_TRANSIT ? { inTransitAt: now } : {}),
        ...(status === InventoryStatus.GHANA_HUB ? { receivedAt: now } : {}),
      },
    });

    return { success: true, data: updatedProducts };
  } catch (error) {
    return { success: false, error: "Failed to perform bulk update" };
  }
}
