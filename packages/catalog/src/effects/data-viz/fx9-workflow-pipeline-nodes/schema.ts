import { z } from "zod";
import spec from "./spec.json";
import { short, unique } from "../fields";

export const paramsSchema = z.object({
  title: short(18),
  nodes: z.array(short(8)).min(3).max(5).refine(unique, "Duplicate nodes"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);