import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(24).refine(s => {
  const [name, share, ...rest] = split(s);
  return !split(s).slice(2).length && short(8).safeParse(name).success && /^\d{1,3}$/.test(share ?? "") && Number(share) >= 1 && Number(share) <= 100;
}, "Expected 名称,占比");

const slices = z.array(row).min(3).max(4).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate slices");
const total = (rows: string[]) => rows.reduce((sum, s) => sum + Number(split(s)[1]), 0);
export const paramsSchema = z.object({
  title: short(18),
  slices: slices.refine(rows => total(rows) <= 100, "Shares exceed one hundred"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
