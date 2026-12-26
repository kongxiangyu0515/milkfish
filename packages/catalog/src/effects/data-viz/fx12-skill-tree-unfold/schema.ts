import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const branch = short(20).refine(value => {
  const [head, leaf, ...rest] = split(value);
  return !rest.length && short(8).safeParse(head).success && short(10).safeParse(leaf).success;
}, "Expected 支线,要点");

export const paramsSchema = z.object({
  title: short(16),
  root: short(10),
  branches: z.array(branch).min(3).max(5)
    .refine(items => unique(items.map(item => split(item)[0]!)), "Duplicate branches"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
