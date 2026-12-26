import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  comment: z.string().trim().regex(/^[^\r\n]+$/).refine(value => Array.from(value).length <= 20),
  lane: z.enum(["top", "middle", "bottom"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
