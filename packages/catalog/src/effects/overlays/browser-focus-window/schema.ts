import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().min(1).refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  url: text(48),
  label: text(12),
  x: z.number().finite().min(0).max(0.9),
  y: z.number().finite().min(0).max(0.9),
  w: z.number().finite().min(0.1).max(1),
  h: z.number().finite().min(0.1).max(1),
}).strict().refine(p => p.x + p.w <= 1 && p.y + p.h <= 1, {
  message: "The focus rectangle must fit inside the page.",
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
