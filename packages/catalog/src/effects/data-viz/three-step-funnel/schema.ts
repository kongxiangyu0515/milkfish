import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  unit: z.string().trim().min(0),
  stages: z.array(z.object({ label: z.string().trim().min(1), value: z.number().finite().positive() }).strict()).length(3),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
