import "server-only";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { z } from "zod";

const CreateSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(6).optional(),
  email: z.string().email().optional(),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role as Role | undefined;
  if (!session?.user?.id || (role !== Role.MANAGER && role !== Role.AGENT && role !== Role.SALES_BOY)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: any = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  let v: z.infer<typeof CreateSchema>;
  try {
    v = CreateSchema.parse(body);
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Invalid input" }, { status: 400 });
  }

  const name = v.name.trim();
  const phone = v.phone?.trim() || "";
  const email = v.email?.trim().toLowerCase() || "";

  let customer = null as any;
  if (phone) customer = await prisma.user.findFirst({ where: { phone, role: Role.CUSTOMER } });
  if (!customer && email) customer = await prisma.user.findFirst({ where: { email, role: Role.CUSTOMER } });

  if (!customer) {
    const safeEmail = email || `walkin+${Date.now()}@phoneshop.local`;
    customer = await prisma.user.create({
      data: { name, phone: phone || undefined, email: safeEmail, role: Role.CUSTOMER },
      select: { id: true, name: true, phone: true, email: true },
    });
  } else {
    customer = await prisma.user.update({
      where: { id: customer.id },
      data: {
        ...(name && name !== customer.name ? { name } : {}),
        ...(phone && phone !== customer.phone ? { phone } : {}),
        ...(email && email !== customer.email ? { email } : {}),
      },
      select: { id: true, name: true, phone: true, email: true },
    });
  }

  return NextResponse.json({ success: true, data: customer });
}

