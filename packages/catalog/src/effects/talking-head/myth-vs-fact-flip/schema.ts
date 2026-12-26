import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => value.trim().length > 0 && Array.from(value).length <= limit);

export const paramsSchema = z.object({
  mythLabel: text(20),
  myth: text(48),
  factLabel: text(20),
  fact: text(48),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
