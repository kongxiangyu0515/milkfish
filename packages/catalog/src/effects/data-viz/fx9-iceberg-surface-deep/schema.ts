import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

export const paramsSchema = z.object({
  title: short(16),
  tip: short(10),
  depth: z.array(short(10)).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);