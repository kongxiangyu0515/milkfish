import { z } from "zod";
import spec from "./spec.json";
import { names, short, split, unique } from "../fields";

const row = short(48).refine(s => {
  const [name,unit,a,b,rule,...rest] = split(s);
  return !rest.length && short(8).safeParse(name).success && short(4).safeParse(unit).success &&
    [a,b].every(v => v && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v) && Number.isFinite(Number(v))) &&
    (rule === "min" || rule === "max");
}, "Expected metric,unit,value A,value B,min or max");

export const paramsSchema = z.object({
  products: names(2,2),
  rows: z.array(row).min(2).max(5).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate metrics"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
