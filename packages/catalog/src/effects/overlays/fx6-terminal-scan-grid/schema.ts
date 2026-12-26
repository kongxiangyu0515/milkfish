import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  columns: z.number().int().min(4).max(10),
  rows: z.number().int().min(3).max(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
