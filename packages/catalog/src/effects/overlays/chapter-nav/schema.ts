import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  sections: z.array(z.string().trim().min(1)).min(2).max(6),
  activeIndex: z.number().int().min(0).max(5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
