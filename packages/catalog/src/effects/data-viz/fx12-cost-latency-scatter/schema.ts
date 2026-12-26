import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const point = short(26).refine(value => {
  const [label, x, y, ...rest] = split(value);
  return !rest.length && short(6).safeParse(label).success &&
    [x, y].every(part => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(part ?? "") && Number.isFinite(Number(part)));
}, "Expected 名称,耗时,成本");

export const paramsSchema = z.object({
  title: short(20),
  xLabel: short(6),
  yLabel: short(6),
  points: z.array(point).min(3).max(6)
    .refine(points => unique(points.map(point => split(point)[0]!)), "Duplicate labels"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
