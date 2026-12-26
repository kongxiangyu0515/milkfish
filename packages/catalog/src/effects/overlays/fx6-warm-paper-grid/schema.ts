import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  cell: z.number().int().min(40).max(96),
  markers: z.boolean(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
