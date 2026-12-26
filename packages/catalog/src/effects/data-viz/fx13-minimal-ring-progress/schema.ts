import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

export const paramsSchema = z.object({
  title: short(12),
  value: z.number().min(0).max(100),
  unit: short(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
