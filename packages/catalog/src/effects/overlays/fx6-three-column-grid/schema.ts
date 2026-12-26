import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  highlight: z.number().int().min(1).max(3),
  heading: z.string().trim().min(1).max(18),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
