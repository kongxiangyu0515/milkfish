import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(26).refine(s => {
  const [item, before, after, ...rest] = split(s);
  return !rest.length && short(8).safeParse(item).success
    && /^\d{1,3}$/.test(before ?? "") && Number(before) <= 100
    && /^\d{1,3}$/.test(after ?? "") && Number(after) <= 100;
}, "Expected 项目,前期数值,后期数值");
export const paramsSchema = z.object({
  title: short(18),
  beforeLabel: short(8),
  afterLabel: short(8),
  rows: z.array(row).min(3).max(4).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate rows"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
