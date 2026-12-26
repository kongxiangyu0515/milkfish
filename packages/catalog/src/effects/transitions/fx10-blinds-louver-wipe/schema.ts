import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  slats: z.number().int().min(4).max(12),
  hintLabel: short(6),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
