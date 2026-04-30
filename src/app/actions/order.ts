"use server";

import { prisma } from "@/lib/prisma";
import { DeliveryFeeMode, OrderStatus, InventoryStatus, Prisma, DeliveryType, StorefrontOrderMode } from "@prisma/client";
import { paystack } from "@/lib/paystack";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const OrderSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1),
      })
    )
    .min(1)
    .optional(),
  deliveryOptionId: z.string().min(1),
  deliveryAddress: z.string().optional(),
});

export async function createOrder(data: z.infer<typeof OrderSchema>) {
  try {
    const validatedData = OrderSchema.parse(data);
    const session = await getServerSession(authOptions);
    const customerId = session?.user?.id;
    if (!customerId) return { success: false, error: "Unauthorized" };

    let mode = StorefrontOrderMode.ONLINE;
    let callDetails = "";
    try {
      const cfg = await prisma.appConfig.findUnique({ where: { id: "singleton" } });
      mode = cfg?.storefrontOrderMode || StorefrontOrderMode.ONLINE;
      callDetails = (cfg?.callToOrderDetails || "").trim();
    } catch {
    }
    if (mode !== StorefrontOrderMode.ONLINE) {
      if (mode === StorefrontOrderMode.CALL) {
        return { success: false, error: callDetails ? `Online ordering is disabled. Call to order: ${callDetails}` : "Online ordering is disabled. Call to order." };
      }
      return { success: false, error: "Online ordering is currently disabled." };
    }

    const customer = await prisma.user.findUnique({
      where: { id: customerId },
      select: { email: true },
    });

    const emailFromDb = customer?.email?.trim().toLowerCase();
    if (!emailFromDb) {
      return { success: false, error: "Customer email not found" };
    }
    if (emailFromDb.endsWith(".local")) {
      return { success: false, error: "Customer email domain is invalid for Paystack" };
    }

    const delivery = await prisma.deliveryOption.findFirst({
      where: { id: validatedData.deliveryOptionId, isActive: true },
      select: { id: true, name: true, type: true, fee: true, feeMode: true, timeframe: true },
    });
    if (!delivery) return { success: false, error: "Delivery option not found" };

    if (delivery.type === DeliveryType.DELIVERY) {
      const addr = (validatedData.deliveryAddress || "").trim();
      if (!addr) return { success: false, error: "Delivery address is required" };
    }

    const itemsInput = validatedData.items
      ? validatedData.items
      : (validatedData.productIds || []).map((id) => ({ productId: id, quantity: 1 }));
    if (itemsInput.length === 0) return { success: false, error: "No products selected" };

    const qtyByProductId = new Map<string, number>();
    for (const it of itemsInput) {
      qtyByProductId.set(it.productId, (qtyByProductId.get(it.productId) || 0) + it.quantity);
    }
    const productIds = Array.from(qtyByProductId.keys());

    let baseTotal = 0;

    await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: {
          id: { in: productIds },
          status: { not: InventoryStatus.SOLD },
        },
        select: { id: true, quantity: true, price: true, isActive: true },
      });

      if (products.length !== productIds.length) {
        throw new Error("One or more products are unavailable");
      }

      const productMap = new Map(products.map((p) => [p.id, p]));

      for (const productId of productIds) {
        const p = productMap.get(productId);
        if (!p) throw new Error("One or more products are unavailable");
        if (p.isActive === false) throw new Error("One or more products are disabled");
        const qty = qtyByProductId.get(productId) || 0;
        if (qty <= 0) throw new Error("Invalid quantity");
        if ((p.quantity || 0) < qty) throw new Error("Insufficient stock for one or more items");
        baseTotal += (p.price || 0) * qty;
      }
    });

    const totalQty = Array.from(qtyByProductId.values()).reduce((s, q) => s + q, 0);
    const computedDeliveryFee =
      delivery.feeMode === DeliveryFeeMode.PER_DEVICE ? (delivery.fee || 0) * totalQty : (delivery.fee || 0);
    const totalAmount = baseTotal + computedDeliveryFee;

    // Initialize Paystack transaction
    const paystackSession = await paystack.initializeTransaction(emailFromDb, totalAmount, {
      items: itemsInput,
      customerId,
      deliveryOptionId: delivery.id,
    });

    const priced = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, price: true },
    });
    const priceMap = new Map(priced.map((p) => [p.id, p.price || 0]));

    const order = await prisma.order.create({
      data: {
        customerId,
        totalAmount,
        status: OrderStatus.PENDING,
        paymentId: paystackSession.reference,
        deliveryOptionId: delivery.id,
        deliveryFee: computedDeliveryFee,
        deliveryName: delivery.name,
        deliveryTimeframe: delivery.timeframe,
        deliveryType: delivery.type,
        deliveryAddress: delivery.type === DeliveryType.DELIVERY ? (validatedData.deliveryAddress || "").trim() : null,
        products: {
          connect: productIds.map((id) => ({ id })),
        },
        items: {
          create: productIds.map((id) => ({
            productId: id,
            quantity: qtyByProductId.get(id) || 1,
            unitPrice: priceMap.get(id) || 0,
          })),
        },
      },
    });

    await prisma.orderEvent.upsert({
      where: { orderId_key: { orderId: order.id, key: "order_created" } },
      create: {
        orderId: order.id,
        key: "order_created",
        title: "Order Processed",
        desc: `Order created and awaiting payment. Items: ${productIds.length}. Delivery: ${delivery.name}.`,
      },
      update: {
        title: "Order Processed",
        desc: `Order created and awaiting payment. Items: ${productIds.length}. Delivery: ${delivery.name}.`,
      },
    });

    return { 
      success: true, 
      data: { 
        orderId: order.id, 
        checkoutUrl: paystackSession.authorization_url,
        reference: paystackSession.reference,
        accessCode: paystackSession.access_code || null
      } 
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: "Invalid checkout payload" };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return { success: false, error: "Database error while creating order" };
    }
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to create order" };
  }
}

export async function getOrder(orderId: string) {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        products: true,
        items: { include: { product: true } },
        events: { select: { key: true, desc: true, title: true, createdAt: true } },
        customer: true,
        deliveryOption: true,
      },
    });
    return { success: true, data: order };
  } catch (error) {
    return { success: false, error: "Order not found" };
  }
}
