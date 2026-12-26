import { z } from "zod";
import spec from "./spec.json";

const pair = z.string().trim().regex(/^\d{1,9},\d{1,9}$/);

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  incomeLabel: z.string().trim().min(1).max(8),
  expenseLabel: z.string().trim().min(1).max(8),
  periods: z.array(pair).min(2).max(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
