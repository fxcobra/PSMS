import "server-only";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  try {
    const id = String(ctx?.params?.id || "").trim();
    if (!id) return NextResponse.json({ success: false, error: "Missing id" }, { status: 400 });

    const item = await prisma.preorderShowcaseItem.findFirst({
      where: { id, isActive: true },
    });
    if (!item) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });

    return NextResponse.json({ success: true, data: item });
  } catch (e: any) {
    const generic = "Failed to load";
    const msg =
      process.env.NODE_ENV !== "production" && typeof e?.message === "string" && e.message.trim()
        ? e.message
        : generic;
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
