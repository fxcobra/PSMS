import "server-only";

import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { InventoryStatus, OrderStatus } from "@prisma/client";

export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const signature = req.headers.get("x-paystack-signature");
  const body = await req.text();

  const hash = crypto.createHmac("sha512", secret).update(body).digest("hex");

  if (!signature || signature !== hash) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let event: any = null;
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (event?.event !== "charge.success") {
    return NextResponse.json({ ok: true });
  }

  const reference = event?.data?.reference as string | undefined;
  if (!reference) {
    return NextResponse.json({ ok: true });
  }

  const order = await prisma.order.findFirst({
    where: { paymentId: reference },
    include: { products: true, customer: true, items: true },
  });

  if (!order || order.status === OrderStatus.PAID) {
    return NextResponse.json({ ok: true });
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
        desc: "Payment confirmed via webhook.",
      },
      update: {
        title: "Payment Confirmed",
        desc: "Payment confirmed via webhook.",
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

  return NextResponse.json({ ok: true });
}
