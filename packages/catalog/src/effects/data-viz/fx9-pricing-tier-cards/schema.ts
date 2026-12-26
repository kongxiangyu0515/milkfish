import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const tier = short(28).refine(s => {
  const [name, price, note, ...rest] = split(s);
  return !rest.length && short(6).safeParse(name).success &&
    short(10).safeParse(price).success && short(10).safeParse(note).success;
}, "Expected 名称,价格,要点");

export const paramsSchema = z.object({
  title: short(18),
  tiers: z.array(tier).length(3).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate tiers"),
  highlight: z.number().int().min(1).max(3),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);