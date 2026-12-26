import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  masthead: z.string().trim().min(1).max(22),
  columns: z.number().int().min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
