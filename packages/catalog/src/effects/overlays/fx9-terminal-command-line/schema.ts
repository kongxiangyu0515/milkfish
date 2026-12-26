import { z } from "zod";
import spec from "./spec.json";

const line = z.string().trim().regex(/^[^\r\n]+$/).refine(value => Array.from(value).length <= 30);

export const paramsSchema = z.object({
  title: z.string().trim().min(1).refine(value => Array.from(value).length <= 20),
  command: line,
  output: z.array(line).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
