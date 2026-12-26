import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  xLabel: z.string().trim().min(1),
  yLabel: z.string().trim().min(1),
  points: z.array(z.object({ label: z.string().trim().min(1), x: z.number().finite().min(0).max(100), y: z.number().finite().min(0).max(100) }).strict()).min(2).max(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
