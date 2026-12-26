import { z } from "zod";
import spec from "./spec.json";
import { names, short, split, unique } from "../fields";

const row = short(48).refine(s => {
  const [label, unit, a, b, ...rest] = split(s);
  return !rest.length && short(10).safeParse(label).success && short(6).safeParse(unit).success &&
    [a, b].every(v => v && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v) && Number.isFinite(Number(v)));
}, "Expected 指标,单位,值甲,值乙");

export const paramsSchema = z.object({
  title: short(20),
  columns: names(2, 2),
  rows: z.array(row).min(3).max(5).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate metrics"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
