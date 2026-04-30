import "server-only";

import { NextResponse } from "next/server";
import { msPhoneDetails } from "@/lib/mobileSpecsScraperApi";

export async function GET(_: Request, { params }: { params: { slug: string } }) {
  try {
    const data = await msPhoneDetails(params.slug);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load device" },
      { status: 502 }
    );
  }
}

