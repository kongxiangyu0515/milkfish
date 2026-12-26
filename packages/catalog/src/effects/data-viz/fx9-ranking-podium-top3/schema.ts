import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../fields";

const entry = short(20).refine(s => {
  const [name, value, ...rest] = split(s);
  return !rest.length && short(6).safeParse(name).success &&
    /^\d+(?:\.\d+)?$/.test(value ?? "") && Number(value) > 0;
}, "Expected 名称,数值");

export const paramsSchema = z.object({
  title: short(16),
  entries: z.array(entry).length(3).refine(rows => unique(rows.map(s => split(s)[0]!)), "Duplicate entries"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);