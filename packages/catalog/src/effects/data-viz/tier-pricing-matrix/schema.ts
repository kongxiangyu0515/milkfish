import { z } from "zod";
import spec from "./spec.json";
import { names, short, unique } from "../fields";

export const paramsSchema = z.object({
  title: short(16),
  tiers: names(3,3),
  prices: z.array(short(8)).length(3),
  features: z.array(short(8)).length(3).refine(unique, "Duplicate features"),
  included: z.array(z.string().regex(/^[01]{3}$/)).length(3),
  recommended: z.number().int().min(1).max(3),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
