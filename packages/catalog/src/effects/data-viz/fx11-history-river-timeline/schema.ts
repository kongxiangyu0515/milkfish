import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(22).refine(s => {
  const [year, event, ...rest] = split(s);
  return !rest.length && /^\d{4}$/.test(year ?? "") && short(10).safeParse(event).success;
}, "Expected 年份,事件");
export const paramsSchema = z.object({
  title: short(18),
  events: z.array(row).min(4).max(5).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate years"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
