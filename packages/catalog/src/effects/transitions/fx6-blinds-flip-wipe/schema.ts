import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  slatCount: z.number().int().min(6).max(14),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
