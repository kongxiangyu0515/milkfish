import { z } from "zod";
import spec from "./spec.json";

const name = z.string().trim().min(1).refine(value => Array.from(value).length <= 10);
const step = z.string().trim().min(1).refine(value => Array.from(value).length <= 14);

export const paramsSchema = z.object({
  client: name,
  server: name,
  steps: z.array(step).min(2).max(4),
  reply: name,
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
