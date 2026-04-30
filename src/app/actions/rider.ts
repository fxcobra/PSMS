"use server";

import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { sendOrderStatusSms } from "@/app/actions/orderSms";

const RiderUpdateSchema = z.object({
  orderId: z.string().min(1),
  status: z.nativeEnum(OrderStatus),
  riderId: z.string().optional(),
});

export async function updateDeliveryStatus(data: z.infer<typeof RiderUpdateSchema>) {
  try {
    const validatedData = RiderUpdateSchema.parse(data);

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { id: validatedData.orderId },
        data: {
          status: validatedData.status,
          riderId: validatedData.riderId,
        },
      });

      const key = `status:${validatedData.status}`;
      const title =
        validatedData.status === OrderStatus.DISPATCHED
          ? "Dispatched"
          : validatedData.status === OrderStatus.DELIVERED
            ? "Delivered"
            : validatedData.status === OrderStatus.CANCELLED
              ? "Cancelled"
              : "Order Update";

      await tx.orderEvent.upsert({
        where: { orderId_key: { orderId: validatedData.orderId, key } },
        create: {
          orderId: validatedData.orderId,
          key,
          title,
          desc: `Status updated to ${validatedData.status}.`,
        },
        update: {
          title,
          desc: `Status updated to ${validatedData.status}.`,
        },
      });

      return o;
    });

    if (validatedData.status === OrderStatus.DISPATCHED || validatedData.status === OrderStatus.DELIVERED || validatedData.status === OrderStatus.CANCELLED) {
      await sendOrderStatusSms({ orderId: validatedData.orderId, status: validatedData.status });
    }

    return { success: true, data: updatedOrder };
  } catch (error) {
    return { success: false, error: "Failed to update delivery status" };
  }
}

export async function getRiderDeliveries(riderId: string) {
  try {
    const orders = await prisma.order.findMany({
      where: {
        riderId,
      },
      include: {
        products: true,
        customer: true,
      },
      orderBy: { updatedAt: "desc" },
    });
    return { success: true, data: orders };
  } catch (error) {
    return { success: false, error: "Failed to fetch deliveries" };
  }
}
