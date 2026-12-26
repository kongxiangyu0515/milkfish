import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  chapters: z.array(z.string().trim().min(1)).min(3).max(5),
  placement: z.enum(["top","bottom"]),
  activeProgressOverride: z.number().min(-1).max(100).refine(value => value === -1 || value >= 0),
  showPercent: z.boolean(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
