import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  baseAmount: z.number().finite().positive().max(100000000),
  inflationPct: z.number().finite().min(0).max(20),
  years: z.number().int().min(1).max(60),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
