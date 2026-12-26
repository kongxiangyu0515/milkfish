import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  year: z.string().trim().min(1).max(10),
  title: z.string().trim().min(1).max(18),
  note: z.string().trim().min(1).max(18),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
