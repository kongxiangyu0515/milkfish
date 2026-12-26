import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const dial = short(24).refine(s => {
  const [label, value, ...rest] = split(s);
  return !rest.length && short(8).safeParse(label).success &&
    /^\d+(?:\.\d+)?$/.test(value ?? "") && Number(value) > 0;
}, "Expected 名称,耗时");

export const paramsSchema = z.object({
  title: short(18),
  ceiling: z.number().finite().min(10).max(5000),
  dials: z.array(dial).length(2).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate names"),
}).strict().refine(d => d.dials.every(s => Number(split(s)[1]) <= d.ceiling), "Reading exceeds ceiling");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);