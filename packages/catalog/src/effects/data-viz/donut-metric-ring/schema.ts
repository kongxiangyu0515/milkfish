import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string(),
  percentage: z.number().finite().int().min(0).max(100),
  primaryLabel: z.string(),
  secondaryLabel: z.string(),
  footnote: z.string(),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
