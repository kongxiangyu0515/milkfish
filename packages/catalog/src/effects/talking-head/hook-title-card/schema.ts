import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  kicker: z.string().trim().min(1),
  headline: z.string().trim().min(1),
  subheadline: z.string(),
  align: z.enum(["left","center"]),
  showGuides: z.boolean(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
