import { z } from "zod";
import spec from "./spec.json";
import { short, series } from "../fields";

export const paramsSchema = z.object({
  title: short(16),
  stages: series(z.number().int().min(0).max(999999999)).refine(rows =>
    rows.length >= 3 && rows[0]!.value > 0 &&
    rows.every(({value}, i) => !i || value <= rows[i-1]!.value),
    "Expected 3–5 non-increasing counts starting above zero"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
