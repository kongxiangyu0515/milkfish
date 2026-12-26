import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string(),
  unit: z.string(),
  highlightMax: z.boolean(),
  series: z.array(z.object({ label: z.string().trim().min(1), value: z.number().finite() })).min(2).max(6),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
