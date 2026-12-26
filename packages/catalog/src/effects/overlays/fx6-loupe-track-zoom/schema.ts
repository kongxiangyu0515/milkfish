import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  zoom: z.number().min(1.5).max(4),
  row: z.number().int().min(1).max(6),
  travel: z.number().min(20).max(60),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
