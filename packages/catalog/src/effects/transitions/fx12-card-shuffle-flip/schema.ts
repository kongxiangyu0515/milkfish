import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  cards: z.number().int().min(3).max(5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
