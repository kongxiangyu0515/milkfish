import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  focusFrom: z.number().finite().min(0).max(1),
  focusTo: z.number().finite().min(0).max(1),
  points: z.array(z.object({ label: z.string().trim().min(1), value: z.number().finite() }).strict()).min(3).max(12),
}).strict().refine(d => d.focusFrom < d.focusTo, "Focus start must be before the end");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
