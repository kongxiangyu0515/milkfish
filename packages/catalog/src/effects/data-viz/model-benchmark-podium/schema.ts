import { z } from "zod";
import spec from "./spec.json";
import { names, short, split } from "../fields";

export const paramsSchema = z.object({
  suite: short(16),
  tasks: names(2,4),
  models: names(3,5),
  results: z.array(short(32)).min(3).max(5),
}).strict().refine(({tasks,models,results}) => results.length === models.length &&
  results.every(row => {
    const cells = split(row);
    return cells.length === tasks.length && cells.every(s => /^\d+$/.test(s) && Number(s) <= 100);
  }), "Expected one integer score from 0 to 100 per model and task");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
