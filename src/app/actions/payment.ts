"use server";

import { prisma } from "@/lib/prisma";
import { paystack } from "@/lib/paystack";
import { InventoryStatus, OrderStatus } from "@prisma/client";
import { z } from "zod";
import { sendOrderStatusSms } from "@/app/actions/orderSms";

const VerifySchema = z.object({
  reference: z.string().min(5),
});

export async function verifyAndFinalizePaystackPayment(input: z.infer<typeof VerifySchema>) {
  try {
    const { reference } = VerifySchema.parse(input);

    const order = await prisma.order.findFirst({
      where: { paymentId: reference },
      include: { products: true, customer: true, items: true },
    });

    if (!order) {
      return { success: false as const, error: "Order not found for this reference" };
    }

    if (order.status === OrderStatus.PAID) {
      return { success: true as const, data: { orderId: order.id, status: order.status } };
    }

    const tx = await paystack.verifyTransaction(reference);

    if (tx.status !== "success") {
      return { success: false as const, error: `Payment not successful (${tx.status})` };
    }

    await prisma.$transaction(async (txdb) => {
      await txdb.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.PAID },
      });

      await txdb.orderEvent.upsert({
        where: { orderId_key: { orderId: order.id, key: "payment_confirmed" } },
        create: {
          orderId: order.id,
          key: "payment_confirmed",
          title: "Payment Confirmed",
          desc: "Payment verified successfully.",
        },
        update: {
          title: "Payment Confirmed",
          desc: "Payment verified successfully.",
        },
      });

      const productIds = Array.from(new Set((order.items || []).map((it) => it.productId)));
      const products = await txdb.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, quantity: true, status: true },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));
      const shortages: Array<{ productId: string; requested: number; available: number }> = [];

      for (const it of order.items || []) {
        const p = productMap.get(it.productId);
        if (!p) continue;
        const requested = Number(it.quantity || 1);
        const available = Number(p.quantity || 0);
        if (available < requested) shortages.push({ productId: it.productId, requested, available });
        const nextQty = available - requested;
        await txdb.product.update({
          where: { id: it.productId },
          data: {
            quantity: Math.max(0, nextQty),
            status: nextQty <= 0 ? InventoryStatus.SOLD : p.status,
          },
        });
      }

      if (shortages.length > 0) {
        await txdb.orderEvent.create({
          data: {
            orderId: order.id,
            key: `stock_shortage`,
            title: "Stock Shortage",
            desc: JSON.stringify({ shortages }),
          },
        });
      }
    });

    await sendOrderStatusSms({ orderId: order.id, status: OrderStatus.PAID });

    return { success: true as const, data: { orderId: order.id, status: OrderStatus.PAID } };
  } catch (error) {
    return { success: false as const, error: "Failed to verify payment" };
  }
}
