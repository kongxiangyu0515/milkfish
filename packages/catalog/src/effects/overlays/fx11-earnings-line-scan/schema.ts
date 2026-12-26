import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(22).refine(s => {
  const [label, value, ...rest] = split(s);
  return !rest.length && short(10).safeParse(label).success && /^\d{1,4}$/.test(value ?? "");
}, "Expected 科目,数值");
export const paramsSchema = z.object({
  title: short(16),
  rows: z.array(row).min(3).max(4).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate rows"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
