import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

const stage = z.object({ label: short(8), value: z.number().finite().min(0).max(100) }).strict();

export const paramsSchema = z.object({
  title: short(14),
  stages: z.array(stage).length(4).refine(rows => new Set(rows.map(row => row.label)).size === rows.length, "Duplicate labels"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
