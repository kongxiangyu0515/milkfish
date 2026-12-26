import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

const row = short(24).refine(value => {
  const parts = value.split(",").map(part => part.trim());
  return parts.length === 3 && (parts[0] ?? "").length > 0 &&
    /^\d+(?:\.\d+)?$/.test(parts[1] ?? "") && /^\d+(?:\.\d+)?$/.test(parts[2] ?? "");
}, "Expected name,number,number");

export const paramsSchema = z.object({
  title: short(14),
  productA: short(10),
  productB: short(10),
  rows: z.array(row).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
