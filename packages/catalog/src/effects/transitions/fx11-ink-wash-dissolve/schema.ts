import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  wetness: z.number().min(0.2).max(1),
  bleed: z.enum(["soft", "sharp"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
