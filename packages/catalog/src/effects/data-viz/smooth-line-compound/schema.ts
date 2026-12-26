import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  highlightLast: z.boolean(),
  points: z.array(z.object({ label: z.string().trim().min(1), value: z.number().finite() }).strict()).min(2).max(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
