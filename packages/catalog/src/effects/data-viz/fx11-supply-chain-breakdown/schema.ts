import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(30).refine(s => {
  const [tier, note, ...rest] = split(s);
  return !split(s).slice(2).length && short(10).safeParse(tier).success && short(12).safeParse(note).success;
}, "Expected 层级,要点");

export const paramsSchema = z.object({
  title: short(18),
  tiers: z.array(row).min(3).max(4).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate tiers"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
