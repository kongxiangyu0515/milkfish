import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  segments: z.array(z.string().trim().regex(/^[^\r\n]+$/)
    .refine(value => Array.from(value).length <= 10)).min(3).max(5),
  activeIndex: z.number().int().min(0).max(4),
}).strict().refine(value => value.activeIndex < value.segments.length,
  "activeIndex must reference a supplied segment");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
