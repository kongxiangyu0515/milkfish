import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().min(1).refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  start: text(10),
  workers: z.array(text(12)).min(2).max(3).refine(items => new Set(items).size === items.length),
  finish: text(10),
  slowIndex: z.number().finite().int().min(0).max(2),
  status: z.enum(["done","blocked"]),
}).strict().refine(p => p.slowIndex < p.workers.length, {
  path: ["slowIndex"], message: "Choose an existing worker.",
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
