import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  position: z.number().min(25).max(75),
  beforeLabel: z.string().trim().min(1).max(10),
  afterLabel: z.string().trim().min(1).max(10),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
