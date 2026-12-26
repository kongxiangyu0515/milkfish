import { z } from "zod";
import spec from "./spec.json";

const row = z.string().trim().regex(/^[^,]{1,8},[^,]{1,12},[^,]{1,8}$/);

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  rows: z.array(row).min(2).max(5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
