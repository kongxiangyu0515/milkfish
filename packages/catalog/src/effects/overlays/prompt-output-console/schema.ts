import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().min(1).refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  prompt: text(48),
  output: text(24),
  kind: z.enum(["text","image"]),
  model: text(12),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
