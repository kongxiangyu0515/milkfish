import { z } from "zod";
import spec from "./spec.json";
const percent = z.number().min(0).max(100);
export const paramsSchema = z.object({
  anchorX: percent,
  anchorY: percent,
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
