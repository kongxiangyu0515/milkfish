import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  heading: z.string(),
  steps: z.array(z.string().trim().min(1)).min(3).max(4),
  highlightActiveStep: z.boolean(),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
