import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  guaranteeLabel: z.string().trim().min(1).max(10),
  demoLabel: z.string().trim().min(1).max(10),
  guaranteePct: z.number().finite().min(0).max(100),
  demoPct: z.number().finite().min(0).max(100),
  note: z.string().trim().min(1).max(40),
}).strict().refine(v => v.guaranteePct + v.demoPct === 100, "Shares must total 100");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
