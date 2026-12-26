import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  label: z.string(),
  prefix: z.string(),
  startValue: z.number().finite().min(-999999999).max(999999999),
  endValue: z.number().finite().min(-999999999).max(999999999),
  suffix: z.string(),
  decimals: z.number().finite().int().min(0).max(4),
  deltaText: z.string(),
  trend: z.enum(["up","down"]),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
