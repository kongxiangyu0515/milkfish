import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  pageLabel: z.string().trim().min(1).max(4),
  sheen: z.number().min(0).max(1),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
