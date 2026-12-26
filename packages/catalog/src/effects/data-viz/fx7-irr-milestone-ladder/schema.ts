import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  principal: z.number().finite().nonnegative().max(100000000),
  ratePct: z.number().finite().min(0).max(30),
  years: z.array(z.string().trim().regex(/^\d{1,2}$/)).min(2).max(6)
    .refine(list => {
      const nums = list.map(Number);
      return nums.every((n, i) => i === 0 || n > nums[i - 1]!);
    }, "Years must ascend"),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
