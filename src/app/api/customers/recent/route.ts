import "server-only";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role as Role | undefined;
  if (!session?.user?.id || (role !== Role.MANAGER && role !== Role.AGENT && role !== Role.SALES_BOY)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const take = Math.max(1, Math.min(1000, Number(url.searchParams.get("take") || 300)));

  const rows = await prisma.user.findMany({
    where: { role: Role.CUSTOMER },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, name: true, email: true, phone: true, createdAt: true },
  });

  return NextResponse.json({ success: true, data: rows });
}

