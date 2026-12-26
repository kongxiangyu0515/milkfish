import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  phrase: z.string().trim().min(1).max(20),
  slant: z.number().min(-10).max(10),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
