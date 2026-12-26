import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  blockCount: z.number().int().min(3).max(6),
  angle: z.number().min(10).max(35),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
