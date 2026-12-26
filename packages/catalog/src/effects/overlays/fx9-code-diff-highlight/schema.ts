import { z } from "zod";
import spec from "./spec.json";

const line = z.string().trim().regex(/^[^\r\n]+$/).refine(value => Array.from(value).length <= 18);

export const paramsSchema = z.object({
  title: line,
  before: z.array(line).min(2).max(4),
  after: z.array(line).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
