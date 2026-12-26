import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

export const paramsSchema = z.object({
  label: short(10),
  words: z.array(short(8)).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
