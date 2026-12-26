import { z } from "zod";
import spec from "./spec.json";
import { short, series } from "../fields";

export const paramsSchema = z.object({
  title: short(16),
  start: z.number().finite(),
  changes: series(),
  unit: short(6),
}).strict().refine(p => Number.isFinite(p.changes.reduce((sum,d) => sum+d.value,p.start)), "Total overflow");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
