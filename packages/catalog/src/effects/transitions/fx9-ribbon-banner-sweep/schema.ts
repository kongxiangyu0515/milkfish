import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  direction: z.enum(["left-to-right", "right-to-left"]),
  bands: z.number().int().min(3).max(6),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);