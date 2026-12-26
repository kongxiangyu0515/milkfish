import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  principal: z.number().finite().positive().max(100000000),
  annualBenefit: z.number().finite().positive().max(100000000),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
