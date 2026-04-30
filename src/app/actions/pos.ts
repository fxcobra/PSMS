"use server";

import { prisma } from "@/lib/prisma";
import { OrderStatus, InventoryStatus, DeliveryType } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { sendPosOrderCreatedSms } from "@/app/actions/orderSms";

const POSOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().min(1),
  })).min(1),
  customerId: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().optional(),
  customerPhone: z.string().optional(),
  paymentMethod: z.enum(["CASH", "MOMO"]),
});

export async function createPOSOrder(data: z.infer<typeof POSOrderSchema>) {
  try {
    const validatedData = POSOrderSchema.parse(data);
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    const cashierName = String((session?.user as any)?.name || "").trim() || null;

    if (role !== "MANAGER" && role !== "AGENT" && role !== "SALES_BOY") {
      return { success: false, error: "Unauthorized for POS operations" };
    }

    let customerId: string;
    
    // Find or create customer
    const email = validatedData.customerEmail?.trim().toLowerCase() || "";
    const phone = validatedData.customerPhone?.trim() || "";
    const typedName = (validatedData.customerName || "").trim();

    let customer = validatedData.customerId
      ? await prisma.user.findUnique({ where: { id: validatedData.customerId } })
      : null;

    if (!customer && phone) {
      customer = await prisma.user.findFirst({ where: { phone, role: "CUSTOMER" } as any });
    }
    if (!customer && email) {
      customer = await prisma.user.findFirst({ where: { email, role: "CUSTOMER" } as any });
    }

    const hasAnyCustomerInfo = Boolean(phone || email || typedName);

    if (!customer && !hasAnyCustomerInfo) {
      customer = await prisma.user.findFirst({ where: { email: "walkin@phoneshop.local" } });
    }

    if (!customer) {
      const safeEmail = email || `walkin+${Date.now()}@phoneshop.local`;
      customer = await prisma.user.create({
        data: {
          name: typedName || "Walk-in Customer",
          email: safeEmail,
          phone: phone || undefined,
          role: "CUSTOMER",
        },
      });
    } else if (customer.role === "CUSTOMER") {
      const update: any = {};
      if (typedName && typedName !== customer.name) update.name = typedName;
      if (phone && phone !== customer.phone) update.phone = phone;
      if (email && email !== customer.email) update.email = email;
      if (Object.keys(update).length) {
        customer = await prisma.user.update({ where: { id: customer.id }, data: update });
      }
    }

    customerId = customer.id;

    // Get pickup delivery option
    let pickupOption = await prisma.deliveryOption.findFirst({
      where: { type: DeliveryType.PICKUP, isActive: true }
    });

    if (!pickupOption) {
      pickupOption = await prisma.deliveryOption.create({
        data: { name: "In-Store Pickup", type: DeliveryType.PICKUP, fee: 0, isActive: true }
      });
    }

    const itemsInput = validatedData.items;
    const qtyByProductId = new Map<string, number>();
    for (const it of itemsInput) {
      qtyByProductId.set(it.productId, (qtyByProductId.get(it.productId) || 0) + it.quantity);
    }
    const productIds = Array.from(qtyByProductId.keys());

    let baseTotal = 0;

    const res = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, status: { not: InventoryStatus.SOLD } },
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
        baseTotal += (p.price || 0) * qty;

        if (p.quantity < qty) {
          throw new Error("Insufficient stock for one or more items");
        }
      }

      const paymentRef = `POS-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const order = await tx.order.create({
        data: {
          customerId,
          totalAmount: baseTotal,
          status: OrderStatus.DELIVERED, // POS is immediately delivered
          paymentId: paymentRef,
          deliveryOptionId: pickupOption!.id,
          deliveryName: pickupOption!.name,
          deliveryType: pickupOption!.type,
          deliveryFee: 0,
        },
      });

      const orderItemsData = itemsInput.map(it => {
        const p = productMap.get(it.productId)!;
        return {
          orderId: order.id,
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: p.price,
        };
      });

      await tx.orderItem.createMany({ data: orderItemsData });

      for (const [pId, qty] of Array.from(qtyByProductId.entries())) {
        const p = productMap.get(pId)!;
        await tx.product.update({
          where: { id: pId },
          data: {
            quantity: p.quantity - qty,
            status: p.quantity - qty === 0 ? InventoryStatus.SOLD : undefined,
            orderId: order.id, // For legacy backward compat if needed
          },
        });
      }

      await tx.orderEvent.createMany({
        data: [
          { orderId: order.id, key: `pos_meta`, title: "POS Meta", desc: JSON.stringify({ paymentMethod: validatedData.paymentMethod, cashierName, customerName: customer?.name || null, customerPhone: customer?.phone || null, customerEmail: customer?.email || null }) },
          { orderId: order.id, key: `status:${OrderStatus.PAID}`, title: "Paid at POS", desc: `Payment received via ${validatedData.paymentMethod}` },
          { orderId: order.id, key: `status:${OrderStatus.DELIVERED}`, title: "Delivered", desc: "Handed over to customer in-store" }
        ]
      });

      return order;
    });

    await sendPosOrderCreatedSms({ orderId: res.id });

    return { success: true as const, data: res };
  } catch (e: any) {
    return { success: false as const, error: e.message || "POS Checkout failed" };
  }
}

const POSReturnSchema = z.object({
  query: z.string().min(1),
  quantity: z.number().int().min(1).max(200),
  paymentMethod: z.enum(["CASH", "MOMO"]),
  reason: z.string().min(2),
  orderId: z.string().optional(),
  productId: z.string().optional(),
});

export async function processPOSReturn(input: z.infer<typeof POSReturnSchema>) {
  try {
    const v = POSReturnSchema.parse(input);
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    const cashierName = String((session?.user as any)?.name || "").trim() || null;
    if (role !== "MANAGER" && role !== "AGENT" && role !== "SALES_BOY") {
      return { success: false as const, error: "Unauthorized" };
    }

    const q = v.query.trim();
    const qLower = q.toLowerCase();

    let order = await prisma.order.findFirst({
      where: {
        OR: [
          { id: v.orderId || q },
          { id: { startsWith: qLower } },
          { paymentId: q },
          { paymentId: { contains: q } },
        ],
      },
      include: { items: true, events: true },
    });

    let productId: string | null = null;
    let purchasedQty: number | null = null;
    if (order) {
      if (v.productId) {
        const it = (order.items || []).find((x) => x.productId === v.productId);
        if (!it) return { success: false as const, error: "Selected item not found in order" };
        productId = it.productId;
        purchasedQty = Number(it.quantity || 0);
      } else {
        if ((order.items || []).length !== 1) {
          return { success: false as const, error: "Select an item to return." };
        }
        productId = order.items[0].productId;
        purchasedQty = Number(order.items[0].quantity || 0);
      }
    } else {
      const product = await prisma.product.findFirst({
        where: {
          OR: [{ identifier: q }, { id: q }],
        },
        select: { id: true, identifier: true, orderId: true },
      });
      productId = product?.id || null;
      if (product?.identifier && product.identifier === q && v.quantity !== 1) {
        return { success: false as const, error: "IMEI returns must have quantity 1" };
      }
      if (product?.orderId) {
        const o = await prisma.order.findUnique({
          where: { id: product.orderId },
          include: { items: true, events: true },
        });
        if (o) {
          order = o as any;
          const it = (o.items || []).find((x) => x.productId === product.id);
          purchasedQty = it ? Number(it.quantity || 0) : null;
        }
      }
    }

    if (!productId) return { success: false as const, error: "Could not find product/order for this return." };

    if (order && purchasedQty != null) {
      const returnedSoFar = (order.events || [])
        .filter((e: any) => String(e?.key || "").startsWith("pos_return:"))
        .reduce((sum: number, e: any) => {
          try {
            const j = e?.desc ? JSON.parse(e.desc) : null;
            if (!j || typeof j !== "object") return sum;
            if (j.productId && String(j.productId) !== String(productId)) return sum;
            const qty = Number(j.qty || 0);
            return sum + (Number.isFinite(qty) && qty > 0 ? qty : 0);
          } catch {
            return sum;
          }
        }, 0);

      const remaining = Math.max(0, Number(purchasedQty) - Number(returnedSoFar));
      if (v.quantity > remaining) {
        return {
          success: false as const,
          error: `Return quantity exceeds purchased quantity (purchased ${purchasedQty}, already returned ${returnedSoFar}, remaining ${remaining}).`,
        };
      }
    }

    await prisma.$transaction(async (tx) => {
      const p = await tx.product.findUnique({ where: { id: productId! }, select: { quantity: true, status: true, receivedAt: true } });
      if (!p) throw new Error("Product not found");
      const nextQty = (p.quantity || 0) + v.quantity;
      await tx.product.update({
        where: { id: productId! },
        data: {
          quantity: nextQty,
          status: InventoryStatus.RMA,
          ...(!p.receivedAt ? { receivedAt: new Date() } : {}),
        },
      });

      if (order) {
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            key: `pos_return:${Date.now()}`,
            title: "Return Processed",
            desc: JSON.stringify({
              productId,
              qty: v.quantity,
              paymentMethod: v.paymentMethod,
              reason: v.reason.trim(),
              cashierName,
            }),
          },
        });
      }
    });

    return { success: true as const, data: { productId } };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to process return" };
  }
}

export async function listRecentPOSOrders(input?: { take?: number }) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT" && role !== "SALES_BOY")) {
      return { success: false as const, error: "Unauthorized" };
    }

    const take = Math.max(1, Math.min(50, Number(input?.take || 20)));
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        items: { include: { product: { select: { id: true, name: true } } } },
        events: { select: { key: true, desc: true } },
      },
    });

    return { success: true as const, data: orders };
  } catch {
    return { success: false as const, error: "Failed to load recent POS orders" };
  }
}

export async function lookupPOSOrder(input: { q: string }) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;
    if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT" && role !== "SALES_BOY")) {
      return { success: false as const, error: "Unauthorized" };
    }

    const q = (input?.q || "").trim();
    if (!q) return { success: false as const, error: "Missing query" };
    const qLower = q.toLowerCase();

    const include = {
      customer: { select: { id: true, name: true, phone: true } },
      items: { include: { product: { select: { id: true, name: true } } } },
      events: { select: { key: true, desc: true } },
    } as const;

    let order = await prisma.order.findFirst({
      where: {
        OR: [
          { id: q },
          { id: { startsWith: qLower } },
          { paymentId: q },
          { paymentId: { contains: q } },
        ],
      },
      include,
    });

    if (!order) {
      const p = await prisma.product.findFirst({
        where: { OR: [{ identifier: q }, { id: q }] },
        select: { orderId: true },
      });
      if (p?.orderId) {
        order = await prisma.order.findUnique({ where: { id: p.orderId }, include });
      }
    }

    if (!order) return { success: false as const, error: "Order not found" };
    return { success: true as const, data: order };
  } catch {
    return { success: false as const, error: "Lookup failed" };
  }
}
