import "server-only";

import { NextResponse } from "next/server";
import { getPublicStorefrontConfig } from "@/app/actions/appConfig";

export async function GET() {
  const storefront = await getPublicStorefrontConfig();
  return NextResponse.json({ success: true, data: { storefront } });
}
