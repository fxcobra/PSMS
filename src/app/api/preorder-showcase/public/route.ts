import "server-only";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const take = Math.max(1, Math.min(60, Number(url.searchParams.get("take") || 24)));

    const items = await prisma.preorderShowcaseItem.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take,
    });

    return NextResponse.json({ success: true, data: items });
  } catch (e: any) {
    const generic = "Failed to load preorders";
    const msg =
      process.env.NODE_ENV !== "production" && typeof e?.message === "string" && e.message.trim()
        ? e.message
        : generic;
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
