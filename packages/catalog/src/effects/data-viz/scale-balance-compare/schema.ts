import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  leftLabel: z.string().trim().min(1),
  rightLabel: z.string().trim().min(1),
  leftValue: z.number().finite().min(0).max(10),
  rightValue: z.number().finite().min(0).max(10),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
