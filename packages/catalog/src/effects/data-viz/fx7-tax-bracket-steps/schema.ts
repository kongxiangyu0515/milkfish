import { z } from "zod";
import spec from "./spec.json";

const bracket = z.string().trim().regex(/^\d{1,9},\d{1,3}(?:\.\d{1,2})?$/);

export const paramsSchema = z.object({
  title: z.string().trim().min(1).max(24),
  brackets: z.array(bracket).min(2).max(8)
    .refine(list => {
      const caps = list.map(s => Number(s.split(",")[0]));
      return caps.every((n, i) => i === 0 || n > caps[i - 1]!);
    }, "Brackets must ascend"),
  current: z.number().finite().nonnegative().max(100000000),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
