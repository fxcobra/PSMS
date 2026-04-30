import "server-only";

import { NextResponse } from "next/server";
import { mpPhoneDetails } from "@/lib/mobilePhonesApi";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const data = await mpPhoneDetails(params.id);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load device" },
      { status: 502 }
    );
  }
}

