import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  riskLabel: z.string().trim().min(1).max(8),
  rewardLabel: z.string().trim().min(1).max(8),
  riskLevel: z.number().finite().min(0).max(100),
  rewardLevel: z.number().finite().min(0).max(100),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
