import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  caption: z.string().trim().min(1).max(16),
  side: z.enum(["right", "left"]),
  tilt: z.number().min(-8).max(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
