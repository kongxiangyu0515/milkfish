import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => value.trim().length > 0 && Array.from(value).length <= limit);

export const paramsSchema = z.object({
  avatar: text(1),
  handle: text(24),
  verified: z.boolean(),
  quote: text(72),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
