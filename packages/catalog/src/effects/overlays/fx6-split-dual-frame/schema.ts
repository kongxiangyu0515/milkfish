import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  leftLabel: z.string().trim().min(1).max(4),
  rightLabel: z.string().trim().min(1).max(4),
  focus: z.enum(["balanced", "left", "right"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
