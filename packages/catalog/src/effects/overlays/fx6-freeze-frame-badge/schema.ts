import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  label: z.string().trim().min(1).max(16),
  timecode: z.string().trim().min(1).max(11),
  tilt: z.number().min(-6).max(6),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
