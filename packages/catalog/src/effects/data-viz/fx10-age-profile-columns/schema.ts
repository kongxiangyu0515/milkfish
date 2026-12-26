import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

const group = z.object({ label: short(10), value: z.number().finite().min(0).max(100) }).strict();

export const paramsSchema = z.object({
  title: short(14),
  groups: z.array(group).length(5).refine(rows => new Set(rows.map(row => row.label)).size === rows.length, "Duplicate labels"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
