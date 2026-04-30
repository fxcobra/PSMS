"use server";

import { prisma } from "@/lib/prisma";
import { DeliveryFeeMode, DeliveryType } from "@prisma/client";
import { z } from "zod";

export async function listDeliveryOptions(input?: { includeInactive?: boolean }) {
  try {
    const includeInactive = Boolean(input?.includeInactive);
    const items = await prisma.deliveryOption.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isActive: "desc" }, { fee: "asc" }, { createdAt: "desc" }],
    });
    return { success: true as const, data: items };
  } catch {
    return { success: false as const, error: "Failed to load delivery options" };
  }
}

const DeliveryCreateSchema = z.object({
  name: z.string().min(1),
  type: z.nativeEnum(DeliveryType),
  fee: z.number().min(0),
  feeMode: z.nativeEnum(DeliveryFeeMode).optional(),
  timeframe: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function createDeliveryOption(input: z.infer<typeof DeliveryCreateSchema>) {
  try {
    const validated = DeliveryCreateSchema.parse(input);
    const created = await prisma.deliveryOption.create({
      data: {
        name: validated.name.trim(),
        type: validated.type,
        fee: validated.fee,
        feeMode: validated.feeMode ?? DeliveryFeeMode.PER_ORDER,
        timeframe: validated.timeframe?.trim() || null,
        isActive: validated.isActive ?? true,
      },
    });
    return { success: true as const, data: created };
  } catch {
    return { success: false as const, error: "Failed to create delivery option" };
  }
}

const DeliveryUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).optional(),
  type: z.nativeEnum(DeliveryType).optional(),
  fee: z.number().min(0).optional(),
  feeMode: z.nativeEnum(DeliveryFeeMode).optional(),
  timeframe: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function updateDeliveryOption(input: z.infer<typeof DeliveryUpdateSchema>) {
  try {
    const validated = DeliveryUpdateSchema.parse(input);
    const updated = await prisma.deliveryOption.update({
      where: { id: validated.id },
      data: {
        ...(validated.name !== undefined ? { name: validated.name.trim() } : {}),
        ...(validated.type !== undefined ? { type: validated.type } : {}),
        ...(validated.fee !== undefined ? { fee: validated.fee } : {}),
        ...(validated.feeMode !== undefined ? { feeMode: validated.feeMode } : {}),
        ...(validated.timeframe !== undefined ? { timeframe: validated.timeframe.trim() || null } : {}),
        ...(validated.isActive !== undefined ? { isActive: validated.isActive } : {}),
      },
    });
    return { success: true as const, data: updated };
  } catch {
    return { success: false as const, error: "Failed to update delivery option" };
  }
}

export async function deleteDeliveryOption(id: string) {
  try {
    if (!id) return { success: false as const, error: "Invalid id" };
    const used = await prisma.order.count({ where: { deliveryOptionId: id } });
    if (used > 0) {
      return { success: false as const, error: "Cannot delete: option is used by existing orders" };
    }
    await prisma.deliveryOption.delete({ where: { id } });
    return { success: true as const };
  } catch {
    return { success: false as const, error: "Failed to delete delivery option" };
  }
}
