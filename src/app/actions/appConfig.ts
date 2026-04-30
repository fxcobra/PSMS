"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { z } from "zod";
import { StorefrontOrderMode } from "@prisma/client";
import { CONDITION_GRADES } from "@/lib/grades";

const UpsertStorefrontConfigSchema = z.object({
  storefrontOrderMode: z.nativeEnum(StorefrontOrderMode),
  callToOrderDetails: z.string().trim().max(500).optional(),
});

export async function getPublicStorefrontConfig() {
  try {
    const cfg = await prisma.appConfig.findUnique({ where: { id: "singleton" } });
    return {
      storefrontOrderMode: cfg?.storefrontOrderMode || StorefrontOrderMode.ONLINE,
      callToOrderDetails: cfg?.callToOrderDetails || "",
      conditionGrades: Array.isArray(cfg?.conditionGrades) ? (cfg?.conditionGrades as any[]) : [...CONDITION_GRADES],
    };
  } catch {
    return {
      storefrontOrderMode: StorefrontOrderMode.ONLINE,
      callToOrderDetails: "",
      conditionGrades: [...CONDITION_GRADES],
    };
  }
}

export async function getConditionGrades() {
  try {
    const cfg = await prisma.appConfig.findUnique({ where: { id: "singleton" }, select: { conditionGrades: true } });
    const raw = Array.isArray(cfg?.conditionGrades) ? (cfg?.conditionGrades as any[]) : null;
    const cleaned = raw
      ? Array.from(new Set(raw.map((x) => String(x || "").trim()).filter(Boolean))).slice(0, 50)
      : null;
    return cleaned && cleaned.length ? cleaned : [...CONDITION_GRADES];
  } catch {
    return [...CONDITION_GRADES];
  }
}

const UpsertConditionGradesSchema = z.object({
  grades: z.array(z.string().trim().min(1).max(60)).min(1).max(50),
});

async function requireManager() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  if (!session?.user?.id || role !== "MANAGER") return null;
  return session;
}

export async function upsertStorefrontConfig(input: z.infer<typeof UpsertStorefrontConfigSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };

  try {
    const v = UpsertStorefrontConfigSchema.parse(input);
    const cfg = await prisma.appConfig.upsert({
      where: { id: "singleton" },
      create: {
        id: "singleton",
        storefrontOrderMode: v.storefrontOrderMode,
        callToOrderDetails: v.callToOrderDetails || null,
      },
      update: {
        storefrontOrderMode: v.storefrontOrderMode,
        callToOrderDetails: v.callToOrderDetails || null,
      },
      select: { storefrontOrderMode: true, callToOrderDetails: true },
    });

    return { success: true as const, data: cfg };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to update storefront config" };
  }
}

export async function upsertConditionGrades(input: z.infer<typeof UpsertConditionGradesSchema>) {
  const s = await requireManager();
  if (!s) return { success: false as const, error: "Unauthorized" };
  try {
    const v = UpsertConditionGradesSchema.parse(input);
    const grades = Array.from(new Set(v.grades.map((x) => x.trim()).filter(Boolean))).slice(0, 50);
    const cfg = await prisma.appConfig.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", conditionGrades: grades as any },
      update: { conditionGrades: grades as any },
      select: { conditionGrades: true },
    });
    return { success: true as const, data: cfg };
  } catch (e: any) {
    return { success: false as const, error: e?.message || "Failed to update conditions" };
  }
}
