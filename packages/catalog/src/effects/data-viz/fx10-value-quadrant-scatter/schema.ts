import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

const point = z.object({
  label: short(8),
  x: z.number().finite().min(0).max(100),
  y: z.number().finite().min(0).max(100),
}).strict();

export const paramsSchema = z.object({
  title: short(14),
  points: z.array(point).min(2).max(8).refine(rows => new Set(rows.map(row => row.label)).size === rows.length, "Duplicate labels"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
