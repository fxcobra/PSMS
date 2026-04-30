import "server-only";

const DIRECT_BASE_URL = (process.env.PHONE_SPECS_API_BASE_URL || "https://api-mobilespecs.azharimm.dev").replace(/\/+$/, "");

const RAPID_BASE_URL = (process.env.PHONE_SPECS_RAPIDAPI_BASE_URL || "https://azharimm-phone-specs.p.rapidapi.com").replace(
  /\/+$/,
  ""
);

function rapidHeaders() {
  const key = process.env.PHONE_SPECS_RAPIDAPI_KEY || process.env.MOBILE_PHONES_RAPIDAPI_KEY;
  const host = process.env.PHONE_SPECS_RAPIDAPI_HOST || "azharimm-phone-specs.p.rapidapi.com";
  if (!key || !host) return null;
  return {
    Accept: "application/json",
    "X-RapidAPI-Key": key,
    "X-RapidAPI-Host": host,
  } as const;
}

async function getJson(baseUrl: string, path: string, headers?: Record<string, string>) {
  const url = `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
  const res = await fetch(url, { cache: "no-store", headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) {
      throw new Error("Too many requests (rate limited). Wait a bit and try again.");
    }
    throw new Error(data?.message || data?.error || `Phone specs API failed (${res.status})`);
  }
  return data;
}

export async function psSearch(query: string) {
  const rapid = rapidHeaders();
  if (!rapid) {
    return getJson(DIRECT_BASE_URL, `/search?query=${encodeURIComponent(query)}`);
  }

  try {
    return await getJson(RAPID_BASE_URL, `/search?query=${encodeURIComponent(query)}`, rapid);
  } catch {
    try {
      return await getJson(RAPID_BASE_URL, `/phones/search/${encodeURIComponent(query)}`, rapid);
    } catch {
      return getJson(RAPID_BASE_URL, `/search?query=${encodeURIComponent(query)}`, rapid);
    }
  }
}

export async function psPhoneDetails(slug: string) {
  const clean = slug.replace(/^\//, "");
  const rapid = rapidHeaders();
  if (!rapid) {
    return getJson(DIRECT_BASE_URL, `/${encodeURIComponent(clean)}`);
  }

  try {
    return await getJson(RAPID_BASE_URL, `/${encodeURIComponent(clean)}`, rapid);
  } catch {
    return getJson(RAPID_BASE_URL, `/phone/${encodeURIComponent(clean)}`, rapid);
  }
}
