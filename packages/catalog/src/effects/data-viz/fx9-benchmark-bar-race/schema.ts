import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const bar = short(24).refine(s => {
  const [label, value, ...rest] = split(s);
  return !rest.length && short(8).safeParse(label).success &&
    /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value ?? "") && Number.isFinite(Number(value));
}, "Expected 名称,分数");

export const paramsSchema = z.object({
  title: short(20),
  bars: z.array(bar).min(3).max(5).refine(bars => unique(bars.map(s => split(s)[0]!)), "Duplicate labels"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
