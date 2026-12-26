import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  points: z.array(z.object({ label: z.string().trim().min(1), value: z.number().finite() })).max(60),
  focusIndex: z.number().int().min(0).max(59),
  note: z.string(),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
