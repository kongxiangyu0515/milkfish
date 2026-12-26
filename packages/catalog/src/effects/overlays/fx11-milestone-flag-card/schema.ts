import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

const row = short(24).refine(s => {
  const [stage, note, ...rest] = split(s);
  return !rest.length && short(8).safeParse(stage).success && short(12).safeParse(note).success;
}, "Expected 阶段,说明");
export const paramsSchema = z.object({
  title: short(14),
  milestones: z.array(row).length(3).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate stages"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
