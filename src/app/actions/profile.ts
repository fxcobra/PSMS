"use server";

import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function getProfileOverview(customerId: string) {
  try {
    if (!customerId) return { success: false as const, error: "Invalid user" };

    const [ordersCount, paidSum] = await Promise.all([
      prisma.order.count({ where: { customerId } }),
      prisma.order.aggregate({
        where: { customerId, status: { in: [OrderStatus.PAID, OrderStatus.DISPATCHED, OrderStatus.DELIVERED] } },
        _sum: { totalAmount: true },
      }),
    ]);

    return {
      success: true as const,
      data: {
        totalOrders: ordersCount,
        totalSpent: paidSum._sum.totalAmount || 0,
        activeReservations: 0,
      },
    };
  } catch {
    return { success: false as const, error: "Failed to load profile" };
  }
}

export async function getProfileContact() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return { success: false as const, error: "Unauthorized" };

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        phone: true,
        deliveryAddress1: true,
        deliveryAddress2: true,
        deliveryCity: true,
        deliveryRegion: true,
        deliveryLandmark: true,
        deliveryInstructions: true,
      },
    });

    return { success: true as const, data: user };
  } catch {
    return { success: false as const, error: "Failed to load profile contact" };
  }
}

const UpdateContactSchema = z.object({
  phone: z.string().optional(),
  deliveryAddress1: z.string().optional(),
  deliveryAddress2: z.string().optional(),
  deliveryCity: z.string().optional(),
  deliveryRegion: z.string().optional(),
  deliveryLandmark: z.string().optional(),
  deliveryInstructions: z.string().optional(),
});

function normalizePhone(input: string) {
  const cleaned = input.replace(/[^\d+]/g, "");
  if (!cleaned) return null;
  if (!cleaned.startsWith("+")) return null;
  if (!/^\+\d{8,15}$/.test(cleaned)) return null;
  return cleaned;
}

export async function updateProfileContact(input: z.infer<typeof UpdateContactSchema>) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return { success: false as const, error: "Unauthorized" };

    const validated = UpdateContactSchema.parse(input);
    const phone = validated.phone != null ? normalizePhone(validated.phone.trim()) : undefined;
    if (validated.phone != null && validated.phone.trim() && !phone) {
      return { success: false as const, error: "Phone must be in international format (e.g. +233XXXXXXXXX)" };
    }

    const toNullableTrim = (v: string | undefined) => {
      if (v === undefined) return undefined;
      const t = v.trim();
      return t ? t : null;
    };

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(phone !== undefined ? { phone } : {}),
        ...(validated.deliveryAddress1 !== undefined ? { deliveryAddress1: toNullableTrim(validated.deliveryAddress1) } : {}),
        ...(validated.deliveryAddress2 !== undefined ? { deliveryAddress2: toNullableTrim(validated.deliveryAddress2) } : {}),
        ...(validated.deliveryCity !== undefined ? { deliveryCity: toNullableTrim(validated.deliveryCity) } : {}),
        ...(validated.deliveryRegion !== undefined ? { deliveryRegion: toNullableTrim(validated.deliveryRegion) } : {}),
        ...(validated.deliveryLandmark !== undefined ? { deliveryLandmark: toNullableTrim(validated.deliveryLandmark) } : {}),
        ...(validated.deliveryInstructions !== undefined ? { deliveryInstructions: toNullableTrim(validated.deliveryInstructions) } : {}),
      },
      select: {
        phone: true,
        deliveryAddress1: true,
        deliveryAddress2: true,
        deliveryCity: true,
        deliveryRegion: true,
        deliveryLandmark: true,
        deliveryInstructions: true,
      },
    });

    return { success: true as const, data: updated };
  } catch {
    return { success: false as const, error: "Failed to update profile contact" };
  }
}

const UpdateAccountSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  currentPassword: z.string().min(6).optional(),
  newPassword: z.string().min(6).optional(),
});

export async function updateProfileAccount(input: z.infer<typeof UpdateAccountSchema>) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return { success: false as const, error: "Unauthorized" };

    const validated = UpdateAccountSchema.parse(input);
    if (!validated.name && !validated.email && !validated.newPassword) {
      return { success: false as const, error: "No changes provided" };
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, password: true },
    });
    if (!user) return { success: false as const, error: "User not found" };

    if (validated.email && validated.email !== user.email) {
      const exists = await prisma.user.findUnique({ where: { email: validated.email }, select: { id: true } });
      if (exists) return { success: false as const, error: "Email already in use" };
    }

    let password: string | undefined;
    if (validated.newPassword) {
      if (!validated.currentPassword) return { success: false as const, error: "Current password is required" };
      if (!user.password) return { success: false as const, error: "Password not set for this account" };
      const ok = await bcrypt.compare(validated.currentPassword, user.password);
      if (!ok) return { success: false as const, error: "Current password is incorrect" };
      password = await bcrypt.hash(validated.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(validated.name !== undefined ? { name: validated.name } : {}),
        ...(validated.email !== undefined ? { email: validated.email } : {}),
        ...(password !== undefined ? { password } : {}),
      },
      select: { name: true, email: true },
    });

    return { success: true as const, data: updated };
  } catch {
    return { success: false as const, error: "Failed to update profile account" };
  }
}
