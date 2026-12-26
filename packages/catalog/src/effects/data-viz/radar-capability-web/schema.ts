import { z } from "zod";
import spec from "./spec.json";
import { series, short } from "../fields";

const scores = series(z.number().int().min(0).max(100)).refine(rows => rows.length === 5, "Expected five scores");

export const paramsSchema = z.object({
  title: short(16),
  baseline: scores,
  candidate: scores,
}).strict().refine(({baseline, candidate}) =>
  baseline.every(axis => candidate.some(row => row.label === axis.label)),
  "Both profiles must use the same five axes");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
