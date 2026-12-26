import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  text: z.string().trim().min(1).max(28),
  tag: z.string().trim().min(1).max(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
