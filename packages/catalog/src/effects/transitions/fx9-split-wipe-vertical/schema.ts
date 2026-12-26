import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  seam: z.number().finite().min(20).max(80),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);