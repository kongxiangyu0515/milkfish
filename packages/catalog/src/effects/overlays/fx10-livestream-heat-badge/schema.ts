import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  room: short(12),
  heat: z.number().int().finite().min(0).max(999999),
  trend: z.enum(["hot", "rising", "steady"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
