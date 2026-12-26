import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const era = short(22).refine(s => {
  const [year, label, ...rest] = split(s);
  return !rest.length && /^\d{4}$/.test(year ?? "") && short(10).safeParse(label).success;
}, "Expected 年份,要点");

export const paramsSchema = z.object({
  title: short(18),
  eras: z.array(era).min(3).max(5).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate years"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);