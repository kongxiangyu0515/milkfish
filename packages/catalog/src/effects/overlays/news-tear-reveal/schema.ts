import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  headline: z.string().trim().min(1),
  caption: z.string().trim().min(1),
  source: z.string().trim().min(1),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
