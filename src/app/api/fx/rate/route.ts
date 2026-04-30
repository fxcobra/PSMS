import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

const QuerySchema = z.object({
  base: z.string().min(3).max(10),
  quote: z.string().min(3).max(10),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    base: (url.searchParams.get("base") || "").toLowerCase(),
    quote: (url.searchParams.get("quote") || "").toLowerCase(),
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }

  const { base, quote } = parsed.data;

  try {
    const primary = `https://latest.currency-api.pages.dev/v1/currencies/${encodeURIComponent(base)}.json`;
    const backup = `https://latest.currency-api.pages.dev/v1/currencies/${encodeURIComponent(base)}.min.json`;

    const res = await fetch(primary, { next: { revalidate: 3600 } });
    const json = await res.json().catch(() => null);

    let data = json;
    if (!res.ok || !json?.[base]) {
      const r2 = await fetch(backup, { next: { revalidate: 3600 } });
      data = await r2.json().catch(() => null);
      if (!r2.ok || !data?.[base]) {
        return NextResponse.json({ error: "Failed to load FX rate" }, { status: 502 });
      }
    }

    const rate = data?.[base]?.[quote];
    if (typeof rate !== "number" || !Number.isFinite(rate)) {
      return NextResponse.json({ error: "Rate not found" }, { status: 404 });
    }

    const resp = NextResponse.json({ base, quote, rate, date: data?.date || null });
    resp.headers.set("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
    return resp;
  } catch (e) {
    return NextResponse.json({ error: "Failed to load FX rate" }, { status: 502 });
  }
}

