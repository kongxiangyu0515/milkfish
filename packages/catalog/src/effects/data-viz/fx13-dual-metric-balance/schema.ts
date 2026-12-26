import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

export const paramsSchema = z.object({
  leftLabel: short(8),
  leftValue: z.number().min(0).max(100),
  rightLabel: short(8),
  rightValue: z.number().min(0).max(100),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
