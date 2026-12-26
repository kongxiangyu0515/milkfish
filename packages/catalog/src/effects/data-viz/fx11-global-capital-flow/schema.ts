import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(36).refine(s => {
  const [from, to, amount, ...rest] = split(s);
  return !split(s).slice(3).length && short(10).safeParse(from).success && short(10).safeParse(to).success && /^\d{1,2}$/.test(amount ?? "");
}, "Expected 来源,去向,规模");

export const paramsSchema = z.object({
  title: short(18),
  flows: z.array(row).min(3).max(4).refine(rows => unique(rows.map(s => split(s).slice(0, 2).join(","))), "Duplicate routes"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
