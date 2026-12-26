import { z } from "zod";
import spec from "./spec.json";
const short = (limit: number) => z.string().trim().min(1)
  .refine(value => Array.from(value).length <= limit, "Too many characters");
const unique = (items: string[]) => new Set(items).size === items.length;
const names = (min: number, max: number) =>
  z.array(short(12)).min(min).max(max).refine(unique, "Duplicate names");

export const paramsSchema = z.object({
  beforeLabel: short(10),
  afterLabel: short(10),
  beforeHours: z.number().min(0.5).max(40),
  afterHours: z.number().min(0).max(40),
}).strict().refine(value => value.afterHours <= value.beforeHours, "After hours must not exceed before hours");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
