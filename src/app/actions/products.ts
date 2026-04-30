"use server";

import { prisma } from "@/lib/prisma";

export async function getProductsByIds(ids: string[]) {
  try {
    const clean = Array.from(new Set(ids.map((x) => x.trim()).filter(Boolean)));
    if (clean.length === 0) return { success: true as const, data: [] as any[] };
    const items = await prisma.product.findMany({
      where: { id: { in: clean } },
    });
    const map = new Map(items.map((p) => [p.id, p]));
    const ordered = clean.map((id) => map.get(id)).filter(Boolean);
    return { success: true as const, data: ordered };
  } catch {
    return { success: false as const, error: "Failed to load products" };
  }
}

export async function listLatestProducts(limit = 3) {
  try {
    const items = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.max(1, Math.min(6, limit)),
    });
    return { success: true as const, data: items };
  } catch {
    return { success: false as const, error: "Failed to load products" };
  }
}

export async function getProductById(id: string) {
  try {
    if (!id) return { success: false as const, error: "Invalid product id" };
    const item = await prisma.product.findUnique({ where: { id } });
    if (!item) return { success: false as const, error: "Product not found" };
    return { success: true as const, data: item };
  } catch {
    return { success: false as const, error: "Failed to load product" };
  }
}
