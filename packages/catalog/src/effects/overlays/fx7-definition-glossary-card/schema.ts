import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  term: z.string().trim().min(1).max(12),
  definition: z.string().trim().min(1).max(36),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
