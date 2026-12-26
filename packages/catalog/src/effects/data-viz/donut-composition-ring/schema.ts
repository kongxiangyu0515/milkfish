import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  centerLabel: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  segments: z.array(z.object({ label: z.string().trim().min(1), value: z.number().finite().positive() }).strict()).min(2).max(6),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
