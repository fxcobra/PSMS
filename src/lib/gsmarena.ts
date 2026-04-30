import "server-only";

import * as cheerio from "cheerio";

const BASE_URL = "https://www.gsmarena.com";

export type GsmArenaSearchResult = {
  name: string;
  slug: string;
  imageUrl?: string;
  detail_url: string;
};

export type GsmArenaSpecCategory = Record<string, string>;

export type GsmArenaPhoneDetails = {
  brand: string;
  model: string;
  imageUrl?: string;
  release_date: string;
  dimensions: string;
  os: string;
  storage: string;
  specifications: Record<string, GsmArenaSpecCategory>;
};

async function getHtml(path: string) {
  const url = `${BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12_000);
  const res = await fetch(url, {
    cache: "no-store",
    signal: ctrl.signal,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  clearTimeout(t);
  if (!res.ok) throw new Error(`GSM Arena request failed (${res.status})`);
  return res.text();
}

export async function gsmarenaSearch(query: string): Promise<GsmArenaSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const html = await getHtml(`/results.php3?sQuickSearch=yes&sName=${encodeURIComponent(q)}`);
  const $ = cheerio.load(html);
  const phones: GsmArenaSearchResult[] = [];

  $(".makers ul li").each((_, el) => {
    const href = $(el).find("a").attr("href");
    if (!href) return;
    const slug = href.replace(".php", "");
    phones.push({
      name: $(el).find("span").text().trim(),
      slug,
      imageUrl: $(el).find("img").attr("src") || undefined,
      detail_url: `/${slug}`,
    });
  });

  return phones;
}

export async function gsmarenaPhoneDetails(slug: string): Promise<GsmArenaPhoneDetails> {
  const clean = slug.trim().replace(/^\//, "").replace(/\.php$/, "");
  if (!clean) throw new Error("Missing slug");

  const html = await getHtml(`/${encodeURIComponent(clean)}.php`);
  const $ = cheerio.load(html);

  const brand = $("h1.specs-phone-name-title a").text().trim();
  const model = $("h1.specs-phone-name-title")
    .contents()
    .filter(function () {
      return (this as any).type === "text";
    })
    .text()
    .trim();
  const imageUrl = $(".specs-photo-main a img").attr("src") || undefined;

  const release_date = $('span[data-spec="released-hl"]').text().trim();
  const dimensions = $('span[data-spec="body-hl"]').text().trim();
  const os = $('span[data-spec="os-hl"]').text().trim();
  const storage = $('span[data-spec="storage-hl"]').text().trim();

  const specifications: Record<string, GsmArenaSpecCategory> = {};

  $("#specs-list table").each((_, table) => {
    const categoryName = $(table).find("th").first().text().trim();
    if (!categoryName) return;

    const categorySpecs: GsmArenaSpecCategory = {};
    const additionalFeatures: string[] = [];

    $(table)
      .find("tr")
      .each((_, row) => {
        const title = $(row).find("td.ttl").text().trim();
        const value = ($(row).find("td.nfo").html() || "").replace(/<br\s*\/?>/gi, "\n").trim();

        if (title && title !== "\u00a0") {
          categorySpecs[title] = value;
        } else if (value) {
          additionalFeatures.push(value);
        }
      });

    if (additionalFeatures.length > 0) {
      categorySpecs["Features"] = additionalFeatures.join("\n");
    }

    if (Object.keys(categorySpecs).length > 0) {
      specifications[categoryName] = categorySpecs;
    }
  });

  return { brand, model, imageUrl, release_date, dimensions, os, storage, specifications };
}

