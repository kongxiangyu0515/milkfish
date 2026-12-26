import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  name: z.string().trim().min(1).max(12),
  role: z.string().trim().min(1).max(16),
  org: z.string().trim().min(1).max(16),
  showOrg: z.boolean(),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
