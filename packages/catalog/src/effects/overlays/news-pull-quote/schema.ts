import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  quote: z.string().trim().min(1),
  attribution: z.string().trim().min(1),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
