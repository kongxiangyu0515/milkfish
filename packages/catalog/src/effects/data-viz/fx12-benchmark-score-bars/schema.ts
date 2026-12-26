import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const bar = short(24).refine(value => {
  const [label, score, ...rest] = split(value);
  return !rest.length && short(8).safeParse(label).success &&
    /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(score ?? "") && Number.isFinite(Number(score));
}, "Expected 名称,分数");

export const paramsSchema = z.object({
  title: short(20),
  unit: short(3),
  bars: z.array(bar).min(3).max(5).refine(bars => unique(bars.map(bar => split(bar)[0]!)), "Duplicate labels"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
