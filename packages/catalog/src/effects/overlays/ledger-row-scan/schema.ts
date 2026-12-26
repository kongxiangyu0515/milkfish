import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  heading: z.string().trim().min(1),
  rows: z.array(z.object({ label: z.string().trim().min(1), value: z.string().trim().min(1), delta: z.string().trim().min(1) }).strict()).min(2).max(6),
  highlight: z.number().int().min(1).max(6),
}).strict().refine(d => d.highlight <= d.rows.length, "Highlight row must exist");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
