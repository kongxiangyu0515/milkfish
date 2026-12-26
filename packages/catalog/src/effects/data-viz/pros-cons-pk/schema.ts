import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  leftLabel: z.string().trim().min(1),
  rightLabel: z.string().trim().min(1),
  pros: z.array(z.string().trim().min(1)).min(1).max(5),
  cons: z.array(z.string().trim().min(1)).min(1).max(5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
