import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  frames: z.number().int().min(2).max(5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
