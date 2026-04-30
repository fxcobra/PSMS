"use server";

import { prisma } from "@/lib/prisma";

export async function listOrderEvents(orderId: string) {
  try {
    if (!orderId) return { success: false as const, error: "Invalid order id" };
    const items = await prisma.orderEvent.findMany({
      where: { orderId },
      orderBy: { createdAt: "desc" },
    });
    return { success: true as const, data: items };
  } catch {
    return { success: false as const, error: "Failed to load events" };
  }
}

export async function upsertOrderEvent(input: {
  orderId: string;
  key?: string;
  title: string;
  desc?: string;
  location?: string;
}) {
  try {
    if (!input.orderId || !input.title) {
      return { success: false as const, error: "Invalid event" };
    }

    if (!input.key) {
      const event = await prisma.orderEvent.create({
        data: {
          orderId: input.orderId,
          title: input.title,
          desc: input.desc,
          location: input.location,
        },
      });
      return { success: true as const, data: event };
    }

    const event = await prisma.orderEvent.upsert({
      where: { orderId_key: { orderId: input.orderId, key: input.key } },
      create: {
        orderId: input.orderId,
        key: input.key,
        title: input.title,
        desc: input.desc,
        location: input.location,
      },
      update: {
        title: input.title,
        desc: input.desc,
        location: input.location,
      },
    });

    return { success: true as const, data: event };
  } catch {
    return { success: false as const, error: "Failed to write event" };
  }
}
