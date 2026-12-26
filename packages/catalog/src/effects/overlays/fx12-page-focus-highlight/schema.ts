import { z } from "zod";
import spec from "./spec.json";
const short = (limit: number) => z.string().trim().min(1)
  .refine(value => Array.from(value).length <= limit, "Too many characters");
const unique = (items: string[]) => new Set(items).size === items.length;
const names = (min: number, max: number) =>
  z.array(short(12)).min(min).max(max).refine(unique, "Duplicate names");

export const paramsSchema = z.object({
  title: short(14),
  note: short(20),
  x: z.number().int().min(0).max(80),
  y: z.number().int().min(0).max(80),
  width: z.number().int().min(8).max(100),
  height: z.number().int().min(8).max(100),
}).strict().refine(value => value.x + value.width <= 100 && value.y + value.height <= 100, "Focus box out of frame");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
