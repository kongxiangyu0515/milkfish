import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  principal: z.number().finite().nonnegative().max(100000000),
  ratePct: z.number().finite().min(0).max(30),
  years: z.number().int().min(2).max(60),
  showSimple: z.boolean(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
