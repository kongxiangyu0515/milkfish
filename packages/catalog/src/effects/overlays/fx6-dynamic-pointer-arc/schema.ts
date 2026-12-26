import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  label: z.string().trim().min(1).max(14),
  targetX: z.number().min(35).max(80),
  targetY: z.number().min(20).max(70),
  curve: z.number().min(-80).max(80),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
