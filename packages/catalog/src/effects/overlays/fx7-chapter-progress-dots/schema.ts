import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  chapters: z.array(z.string().trim().min(1).max(8)).min(3).max(6),
  placement: z.enum(["top", "bottom"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
