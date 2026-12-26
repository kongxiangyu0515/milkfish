import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  keyword: z.string().trim().min(1).max(14),
  thickness: z.number().min(4).max(12),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
