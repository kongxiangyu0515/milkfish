import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  anchorX: z.number().finite().min(0).max(100),
  anchorY: z.number().finite().min(0).max(100),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);