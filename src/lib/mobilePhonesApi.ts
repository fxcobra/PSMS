import "server-only";

function required(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

function getBaseUrl() {
  return required("MOBILE_PHONES_API_BASE_URL");
}

function getHeaders() {
  const key = required("MOBILE_PHONES_RAPIDAPI_KEY");
  const host = required("MOBILE_PHONES_RAPIDAPI_HOST");
  return {
    Accept: "application/json",
    "X-RapidAPI-Key": key,
    "X-RapidAPI-Host": host,
  } as const;
}

async function getJson(path: string) {
  const base = getBaseUrl().replace(/\/+$/, "");
  const url = `${base}${path.startsWith("/") ? "" : "/"}${path}`;
  const res = await fetch(url, { headers: getHeaders(), cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Mobile phones API failed (${res.status})`);
  }
  return data;
}

export async function mpBrands() {
  return getJson("/brands");
}

export async function mpPhonesByBrand(brandId: string) {
  return getJson(`/${encodeURIComponent(brandId)}/phones`);
}

export async function mpPhoneDetails(id: string) {
  return getJson(`/phones/${encodeURIComponent(id)}`);
}

export async function mpSearch(q: string) {
  const join = "/search";
  const sep = join.includes("?") ? "&" : "?";
  return getJson(`${join}${sep}q=${encodeURIComponent(q)}`);
}

