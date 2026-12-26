import { z } from "zod";
import spec from "./spec.json";

const row = z.object({ label: z.string().trim().min(1), value: z.number().finite() }).strict();
const series = z.array(row).min(2).max(6);

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  legendA: z.string().trim().min(1),
  legendB: z.string().trim().min(1),
  seriesA: series,
  seriesB: series,
}).strict().refine(d => d.seriesA.map(r => r.label).join("\u0001") === d.seriesB.map(r => r.label).join("\u0001"),
  "Category labels must match between the two series");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
