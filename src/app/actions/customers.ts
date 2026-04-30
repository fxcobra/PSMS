"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { OrderStatus, Role } from "@prisma/client";
import { z } from "zod";

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

async function requirePosStaff() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT" && role !== "SALES_BOY")) return null;
  return session;
}

const ListCustomersSchema = z.object({
  page: z.number().int().positive().optional(),
  take: z.number().int().positive().max(200).optional(),
  q: z.string().optional(),
});

const SearchCustomersSchema = z.object({
  q: z.string().min(1),
  take: z.number().int().positive().max(50).optional(),
});

export async function searchCustomers(input: z.infer<typeof SearchCustomersSchema>) {
  const s = await requirePosStaff();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = SearchCustomersSchema.parse(input);
    const take = Math.max(1, Math.min(50, Number(v.take ?? 8)));
    const q = v.q.trim();

    const rows = await prisma.user.findMany({
      where: {
        role: Role.CUSTOMER,
        OR: [
          { name: { contains: q } },
          { email: { contains: q } },
          { phone: { contains: q } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, name: true, email: true, phone: true },
    });

    return { success: true as const, data: rows };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to search customers" };
  }
}

export async function listCustomers(input?: z.infer<typeof ListCustomersSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = ListCustomersSchema.parse(input || {});
    const take = Math.max(1, Math.min(200, Number(v.take ?? 50)));
    const page = Math.max(1, Number(v.page ?? 1));
    const skip = (page - 1) * take;
    const q = (v.q || "").trim();

    const where: any = {
      role: Role.CUSTOMER,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { email: { contains: q } },
              { phone: { contains: q } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          createdAt: true,
          _count: { select: { orders: true } },
          orders: { select: { totalAmount: true, status: true }, orderBy: { createdAt: "desc" }, take: 200 },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const data = rows.map((u) => {
      const totalSpent = (u.orders || [])
        .filter((o) => o.status !== OrderStatus.PENDING && o.status !== OrderStatus.CANCELLED)
        .reduce((s2, o) => s2 + Number(o.totalAmount || 0), 0);
      const outstanding = (u.orders || [])
        .filter((o) => o.status === OrderStatus.PENDING)
        .reduce((s2, o) => s2 + Number(o.totalAmount || 0), 0);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        createdAt: u.createdAt,
        ordersCount: u._count.orders,
        totalSpent,
        outstanding,
      };
    });

    return { success: true as const, data, total, page, take };
  } catch {
    return { success: false as const, error: "Failed to load customers" };
  }
}

export async function getCustomerLedger(customerId: string) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const customer = await prisma.user.findUnique({
      where: { id: customerId },
      select: { id: true, name: true, email: true, phone: true, createdAt: true, role: true },
    });
    if (!customer) return { success: false as const, error: "Customer not found" };

    const orders = await prisma.order.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, status: true, totalAmount: true, paymentId: true, deliveryType: true, deliveryName: true },
      take: 500,
    });

    const ledger = orders.map((o) => {
      const debit = Number(o.totalAmount || 0);
      const paid = o.status !== OrderStatus.PENDING && o.status !== OrderStatus.CANCELLED;
      const credit = paid ? debit : 0;
      return {
        date: o.createdAt,
        ref: o.id,
        type: "ORDER",
        status: o.status,
        description: o.deliveryName ? `Order • ${o.deliveryName}` : "Order",
        debit,
        credit,
        balanceDelta: debit - credit,
        paymentId: o.paymentId,
      };
    });

    const totals = ledger.reduce(
      (acc, l) => {
        acc.debit += l.debit;
        acc.credit += l.credit;
        return acc;
      },
      { debit: 0, credit: 0 }
    );

    const balance = totals.debit - totals.credit;

    return { success: true as const, data: { customer, ledger, totals, balance } };
  } catch {
    return { success: false as const, error: "Failed to load customer ledger" };
  }
}
