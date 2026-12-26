import { z } from "zod";
import spec from "./spec.json";
import { series, short } from "../fields";

const price = z.number().finite().min(0).max(1000000);
export const paramsSchema = z.object({
  prices: series(price),
  scores: series(z.number().finite().min(0).max(100)),
  budget: price,
  currency: short(6),
}).strict().refine(({prices,scores}) => prices.length === scores.length &&
  prices.every(p => scores.some(s => s.label === p.label)), "Tier labels must match");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
