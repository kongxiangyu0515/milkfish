import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  label: z.string().trim().min(1).max(8),
  value: z.number().finite().nonnegative().max(100000000),
  suffix: z.string().trim().min(1).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
