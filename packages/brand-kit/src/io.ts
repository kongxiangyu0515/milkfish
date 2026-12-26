import { BrandKitSchema, type BrandKit } from "./schema";

export const MAX_BRAND_KIT_BYTES = 16 * 1024;

export function parseBrandKit(json: string): BrandKit {
  if (typeof json !== "string" || json.length > MAX_BRAND_KIT_BYTES ||
      new TextEncoder().encode(json).length > MAX_BRAND_KIT_BYTES) {
    throw new TypeError("品牌包必须是 16 KiB 以内的 JSON 字符串");
  }
  return BrandKitSchema.parse(JSON.parse(json));
}

export function serializeBrandKit(kit: BrandKit): string {
  return JSON.stringify(BrandKitSchema.parse(kit), null, 2);
}
