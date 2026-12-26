import { BrandKitSchema, isDataRecord, type BrandKit } from "./schema";

type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
export type BrandKitOverrides = DeepPartial<BrandKit>;

// Only descend into known object fields on the validated, private copy.
function applyOverrides(target: Record<string, unknown>, overrides: unknown) {
  if (!isDataRecord(overrides)) throw new TypeError("品牌包覆盖项必须是普通数据对象");
  for (const [key, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(target, key) || value === undefined) throw new TypeError("无效的品牌包覆盖字段");
    const current = target[key];
    if (isDataRecord(current)) applyOverrides(current, value);
    else target[key] = value;
  }
}

export function mergeBrandKit(base: BrandKit, overrides: BrandKitOverrides): BrandKit {
  const copy = BrandKitSchema.parse(base);
  applyOverrides(copy, overrides);
  return BrandKitSchema.parse(copy);
}
