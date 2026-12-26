import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  leadText: z.string().trim().min(1),
  keyword: z.string().trim().min(1),
  annotation: z.string().trim().min(1),
  badgeText: z.string().trim().min(1),
  markerSkew: z.number().min(-20).max(20),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
