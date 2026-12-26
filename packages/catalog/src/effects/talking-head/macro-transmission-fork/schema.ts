import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().min(1).refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  trigger: text(12),
  via: text(12),
  branches: z.array(text(12)).min(2).max(2).refine(items => new Set(items).size === items.length),
  signs: z.array(z.enum(["↑", "↓", "≈"])).length(2),
  caveat: text(16),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
