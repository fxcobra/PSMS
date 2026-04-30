import "server-only";

import { gsmarenaPhoneDetails, gsmarenaSearch } from "@/lib/gsmarena";

export async function msSearch(query: string) {
  return gsmarenaSearch(query);
}

export async function msPhoneDetails(slug: string) {
  return gsmarenaPhoneDetails(slug);
}
