"use server";

import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

const StaffRegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(Role),
});

export async function registerStaff(data: z.infer<typeof StaffRegisterSchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const validatedData = StaffRegisterSchema.parse(data);

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email },
    });

    if (existingUser) {
      return { success: false, error: "Email already in use" };
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(validatedData.password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        password: hashedPassword,
        role: validatedData.role,
      },
    });

    return { success: true, data: user };
  } catch (error) {
    return { success: false, error: "Failed to register staff member" };
  }
}

export async function getStaff() {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const staff = await prisma.user.findMany({
      where: {
        role: { in: ["MANAGER", "AGENT", "RIDER", "SALES_BOY"] },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
    return { success: true, data: staff };
  } catch (error) {
    return { success: false, error: "Failed to fetch staff members" };
  }
}

const PolicySchema = z.object({
  role: z.nativeEnum(Role),
  allowedPrefixes: z.array(z.string().min(1)).max(200).optional(),
  allowedNavHrefs: z.array(z.string().min(1)).max(200).optional(),
});

export async function getRolePolicies() {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };
    const rows = await prisma.rolePolicy.findMany({
      orderBy: { role: "asc" },
      select: { role: true, allowedPrefixes: true, allowedNavHrefs: true, updatedAt: true },
    });
    return { success: true as const, data: rows };
  } catch {
    return { success: false as const, error: "Failed to load role policies" };
  }
}

export async function upsertRolePolicy(input: z.infer<typeof PolicySchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };
    const v = PolicySchema.parse(input);
    const updated = await prisma.rolePolicy.upsert({
      where: { role: v.role },
      create: {
        role: v.role,
        allowedPrefixes: v.allowedPrefixes ?? [],
        allowedNavHrefs: v.allowedNavHrefs ?? [],
      },
      update: {
        allowedPrefixes: v.allowedPrefixes ?? [],
        allowedNavHrefs: v.allowedNavHrefs ?? [],
      },
      select: { role: true, allowedPrefixes: true, allowedNavHrefs: true, updatedAt: true },
    });
    return { success: true as const, data: updated };
  } catch {
    return { success: false as const, error: "Failed to save role policy" };
  }
}

export async function getUsers() {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });
    return { success: true as const, data: users };
  } catch {
    return { success: false as const, error: "Failed to fetch users" };
  }
}

const UpdateUserRoleSchema = z.object({
  userId: z.string().min(1),
  role: z.nativeEnum(Role),
});

export async function updateUserRole(input: z.infer<typeof UpdateUserRoleSchema>) {
  try {
    const s = await requireManager();
    if (!s) return { success: false as const, error: "Unauthorized" };

    const v = UpdateUserRoleSchema.parse(input);
    const updated = await prisma.user.update({
      where: { id: v.userId },
      data: { role: v.role },
      select: { id: true, role: true },
    });
    return { success: true as const, data: updated };
  } catch {
    return { success: false as const, error: "Failed to update user role" };
  }
}
