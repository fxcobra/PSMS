"use server";

import { prisma } from "@/lib/prisma";
import { InventoryStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getConditionGrades } from "@/app/actions/appConfig";

async function requireStaff() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || (role !== "MANAGER" && role !== "AGENT")) return null;
  return session;
}

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

function canonicalizeGradeFromList(allowed: string[], grade: string) {
  const inNorm = String(grade || "").trim().toUpperCase();
  if (!inNorm) return null;
  for (const g of allowed) {
    const norm = String(g || "").trim().toUpperCase();
    if (norm && norm === inNorm) return String(g);
  }
  return null;
}

const BaseProductSchema = z.object({
  name: z.string().trim().min(2),
  brand: z.string().trim().min(1),
  category: z.string().trim().min(1),
  specs: z.string().trim().min(1),
  storage: z.string().trim().optional(),
  ram: z.string().trim().optional(),
  price: z.number().positive(),
  grade: z.string().trim().min(1).max(60),
  identifier: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.length >= 6, { message: "Identifier is too short" }),
  quantity: z.number().int().positive().max(200),
  batchId: z.string().optional(),
  location: z.string().optional(),
  image: z.string().min(1).optional(),
  images: z.array(z.string().min(1)).max(10).optional(),
});

const AddInventorySchema = BaseProductSchema.extend({
  purchaseCny: z.number().positive(),
  fxRateCnyToGhs: z.number().positive(),
});

const AddShopInventorySchema = BaseProductSchema.extend({
  purchaseCny: z.number().positive().optional(),
  fxRateCnyToGhs: z.number().positive().optional(),
});

const BulkShopInventorySchema = z.object({
  rows: z.array(
    z.object({
      name: z.string().trim().min(2),
      brand: z.string().trim().min(1),
      category: z.string().trim().min(1),
      specs: z.string().trim().min(1),
      storage: z.string().trim().optional(),
      ram: z.string().trim().optional(),
      price: z.number().positive(),
      quantity: z.number().int().positive().max(200),
      grade: z.string().trim().min(1).max(60),
      location: z.string().trim().optional(),
      image: z.string().trim().optional(),
      images: z.array(z.string().trim()).optional(),
    })
  ).min(1).max(500),
});

export async function addInventory(data: z.infer<typeof AddInventorySchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validatedData = AddInventorySchema.parse(data);
    const allowedGrades = await getConditionGrades();
    const grade = canonicalizeGradeFromList(allowedGrades, validatedData.grade);
    if (!grade) {
      return { success: false as const, error: `Invalid Grade. Allowed: ${allowedGrades.join(", ")}` };
    }

    const quantity = validatedData.quantity;
    if (quantity > 1 && validatedData.identifier) {
      return { success: false as const, error: "Identifier must be empty when adding multiple devices" };
    }

    const product = await prisma.product.create({
      data: {
        ...validatedData,
        grade,
        identifier: quantity > 1 ? undefined : validatedData.identifier,
        quantity,
        status: InventoryStatus.CHINA_WAREHOUSE,
      },
    });

    return { success: true, data: product };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: "This identifier already exists in inventory" };
    }
    return { success: false, error: "Internal Server Error" };
  }
}

export async function addShopInventory(data: z.infer<typeof AddShopInventorySchema>) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validatedData = AddShopInventorySchema.parse(data);
    const allowedGrades = await getConditionGrades();
    const grade = canonicalizeGradeFromList(allowedGrades, validatedData.grade);
    if (!grade) {
      return { success: false as const, error: `Invalid Grade. Allowed: ${allowedGrades.join(", ")}` };
    }
    const now = new Date();

    const quantity = validatedData.quantity;
    if (quantity > 1 && validatedData.identifier) {
      return { success: false as const, error: "Identifier must be empty when adding multiple devices" };
    }

    const product = await prisma.product.create({
      data: {
        ...validatedData,
        grade,
        batchId: undefined,
        identifier: quantity > 1 ? undefined : validatedData.identifier,
        quantity,
        status: InventoryStatus.GHANA_HUB,
        location: validatedData.location?.trim() || "Kumasi Hub",
        receivedAt: now,
      },
    });

    return { success: true as const, data: product };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false as const, error: error.issues };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false as const, error: "This identifier already exists in inventory" };
    }
    return { success: false as const, error: "Internal Server Error" };
  }
}

export async function bulkAddShopInventory(input: z.infer<typeof BulkShopInventorySchema>) {
  try {
    const s = await requireStaff();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validated = BulkShopInventorySchema.parse(input);
    const rows = validated.rows;
    const now = new Date();
    const allowedGrades = await getConditionGrades();

    const data = rows.map((r, idx) => {
      const grade = canonicalizeGradeFromList(allowedGrades, r.grade);
      if (!grade) {
        throw new Error(`Row ${idx + 2}: Invalid Grade. Allowed: ${allowedGrades.join(", ")}`);
      }
      return {
      name: r.name,
      brand: r.brand,
      category: r.category,
      specs: r.specs,
      storage: r.storage || null,
      ram: r.ram || null,
      price: r.price,
      quantity: r.quantity,
      grade,
      status: InventoryStatus.GHANA_HUB,
      location: r.location?.trim() || "Kumasi Hub",
      receivedAt: now,
      image: r.image?.trim() || null,
      images: Array.isArray(r.images) && r.images.length ? r.images : undefined,
      isActive: true,
      };
    }) as any[];

    try {
      const created = await prisma.product.createMany({ data });
      return { success: true as const, data: { count: created.count } };
    } catch (e: any) {
      for (let i = 0; i < data.length; i++) {
        try {
          await prisma.product.create({ data: data[i] });
        } catch (rowErr: any) {
          const msg =
            rowErr instanceof Prisma.PrismaClientKnownRequestError
              ? `${rowErr.code}: ${rowErr.message}`
              : rowErr?.message || "Failed to insert row";
          return { success: false as const, error: `Row ${i + 2}: ${msg}` };
        }
      }
      const msg =
        e instanceof Prisma.PrismaClientKnownRequestError ? `${e.code}: ${e.message}` : e?.message || "Failed to import shop stock";
      return { success: false as const, error: msg };
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false as const, error: error.issues[0]?.message || "Invalid import file" };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return { success: false as const, error: `${error.code}: ${error.message}` };
    }
    return { success: false as const, error: error instanceof Error ? error.message : "Failed to import shop stock" };
  }
}

export async function getInventory() {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };
    const inventory = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
    });
    return { success: true, data: inventory };
  } catch (error) {
    return { success: false, error: "Failed to fetch inventory" };
  }
}
