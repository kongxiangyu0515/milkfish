import { z } from "zod";
import spec from "./spec.json";
const short = (limit: number) => z.string().trim().min(1)
  .refine(value => Array.from(value).length <= limit, "Too many characters");
const unique = (items: string[]) => new Set(items).size === items.length;
const names = (min: number, max: number) =>
  z.array(short(12)).min(min).max(max).refine(unique, "Duplicate names");

export const paramsSchema = z.object({
  title: short(16),
  steps: names(3, 5),
  conclusion: short(24),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
