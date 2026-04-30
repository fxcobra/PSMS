"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const SearchSchema = z.object({
  query: z.string().optional(),
  brand: z.string().optional(),
  category: z.string().optional(),
  grade: z.string().optional(),
  storage: z.string().optional(),
  ram: z.string().optional(),
  location: z.string().optional(),
  status: z.array(z.nativeEnum(InventoryStatus)).optional(),
  minPrice: z.number().optional(),
  maxPrice: z.number().optional(),
  take: z.number().int().positive().max(100).optional(),
  page: z.number().int().positive().optional(),
  includeInactive: z.boolean().optional(),
});

export async function searchInventory(params: z.infer<typeof SearchSchema>) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role as string | undefined;
    const isStaff = role === "MANAGER" || role === "AGENT";

    const validatedParams = SearchSchema.parse(params);
    const take = validatedParams.take ?? 40;
    const page = validatedParams.page ?? 1;
    const skip = (page - 1) * take;

    const statusInput = Array.isArray(validatedParams.status) ? validatedParams.status : null;
    const publicAllowed = [InventoryStatus.GHANA_HUB, InventoryStatus.IN_TRANSIT] as const;
    const statusSanitized = (() => {
      if (isStaff) {
        if (statusInput && role !== "MANAGER") {
          return statusInput.filter((s) => s !== InventoryStatus.CHINA_WAREHOUSE);
        }
        return statusInput;
      }
      if (statusInput) {
        return statusInput.filter((s) => publicAllowed.includes(s as any));
      }
      return Array.from(publicAllowed);
    })();

    if ((statusSanitized?.length || 0) === 0) {
      return { success: true as const, data: [], total: 0, page, take };
    }

    const where = {
      AND: [
        validatedParams.query
          ? {
              OR: [
                { name: { contains: validatedParams.query } },
                { specs: { contains: validatedParams.query } },
                { brand: { contains: validatedParams.query } },
                { category: { contains: validatedParams.query } },
                { storage: { contains: validatedParams.query } },
                { ram: { contains: validatedParams.query } },
                { location: { contains: validatedParams.query } },
                { identifier: { contains: validatedParams.query } },
                { batch: { is: { code: { contains: validatedParams.query } } } },
                { batch: { is: { name: { contains: validatedParams.query } } } },
              ],
            }
          : {},
        validatedParams.brand && validatedParams.brand !== "All Brands" ? { brand: validatedParams.brand } : {},
        validatedParams.category && validatedParams.category !== "All Categories" ? { category: validatedParams.category } : {},
        validatedParams.grade && validatedParams.grade !== "All Grades" ? { grade: validatedParams.grade } : {},
        validatedParams.storage && validatedParams.storage !== "All Storage" ? { storage: validatedParams.storage } : {},
        validatedParams.ram && validatedParams.ram !== "All RAM" ? { ram: validatedParams.ram } : {},
        validatedParams.location && validatedParams.location !== "All Locations" ? { location: validatedParams.location } : {},
        statusSanitized?.length ? { status: { in: statusSanitized } } : {},
        isStaff && validatedParams.includeInactive ? {} : { isActive: true },
        {
          price: {
            gte: validatedParams.minPrice || 0,
            lte: validatedParams.maxPrice || 1000000,
          },
        },
      ],
    } as any;

    const staffSelect = {
      id: true,
      name: true,
      brand: true,
      category: true,
      specs: true,
      storage: true,
      ram: true,
      identifier: true,
      price: true,
      grade: true,
      status: true,
      quantity: true,
      location: true,
      image: true,
      isActive: true,
      batchId: true,
      batch: { select: { code: true, name: true } },
      createdAt: true,
    } as const;

    const publicSelect = {
      id: true,
      name: true,
      brand: true,
      category: true,
      specs: true,
      storage: true,
      ram: true,
      price: true,
      grade: true,
      status: true,
      quantity: true,
      location: true,
      image: true,
      createdAt: true,
    } as const;

    const [total, products] = await prisma.$transaction([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        select: isStaff ? staffSelect : publicSelect,
      orderBy: { createdAt: "desc" },
      take,
      skip,
      }),
    ]);

    return { success: true as const, data: products, total, page, take };
  } catch (error) {
    return { success: false, error: "Search failed" };
  }
}

export async function getInventoryStats() {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role as string | undefined;
    if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT")) {
      return { success: false as const, error: "Unauthorized" };
    }

    const accessibleWhere = role !== "MANAGER" ? { status: { not: "CHINA_WAREHOUSE" } } : {};
    const [total, inChina, inTransit, inGhana, sold] = await Promise.all([
      prisma.product.aggregate({ where: accessibleWhere as any, _sum: { quantity: true } }),
      role === "MANAGER"
        ? prisma.product.aggregate({ where: { status: "CHINA_WAREHOUSE" }, _sum: { quantity: true } })
        : Promise.resolve({ _sum: { quantity: 0 } } as any),
      prisma.product.aggregate({ where: { status: "IN_TRANSIT" }, _sum: { quantity: true } }),
      prisma.product.aggregate({ where: { status: "GHANA_HUB" }, _sum: { quantity: true } }),
      prisma.product.aggregate({ where: { status: "SOLD" }, _sum: { quantity: true } }),
    ]);

    return {
      success: true,
      data: {
        total: total._sum.quantity || 0,
        inChina: inChina._sum.quantity || 0,
        inTransit: inTransit._sum.quantity || 0,
        inGhana: inGhana._sum.quantity || 0,
        sold: sold._sum.quantity || 0,
      }
    };
  } catch (error) {
    return { success: false, error: "Failed to fetch stats" };
  }
}
