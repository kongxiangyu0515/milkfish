import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => Array.from(value).length <= limit);

export const paramsSchema = z.object({
  heading: text(24),
  columns: z.array(z.string().refine(row => {
    const fields = row.split("=");
    return fields.length === 3 && fields.every((s, i) => text(i === 2 ? 24 : 12).safeParse(s).success);
  }, "Expected 概念=生活比喻=风险标签, max 12/12/24 characters")).min(2).max(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
