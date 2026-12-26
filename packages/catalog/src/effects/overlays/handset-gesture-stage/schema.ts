import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().min(1).refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  screen: text(12),
  x: z.number().finite().min(0.2).max(0.8),
  y: z.number().finite().min(0.4).max(0.8),
  scroll: z.number().finite().min(0).max(0.3),
  zoom: z.number().finite().min(1).max(2.5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
