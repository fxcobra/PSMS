import { NextResponse } from "next/server";
import { verifyAndFinalizePaystackPayment } from "@/app/actions/payment";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const reference = (url.searchParams.get("reference") || "").trim();
  if (!reference) {
    return NextResponse.json(
      { success: false, error: "Missing reference" },
      { status: 400, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const r = await verifyAndFinalizePaystackPayment({ reference });
  return NextResponse.json(r, {
    status: r.success ? 200 : 400,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
