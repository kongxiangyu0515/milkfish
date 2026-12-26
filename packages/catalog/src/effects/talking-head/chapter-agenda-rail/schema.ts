import { z } from "zod";
import spec from "./spec.json";

const text = (limit: number) => z.string().trim().regex(/^[^\r\n]+$/)
  .refine(value => value.trim().length > 0 && Array.from(value).length <= limit);

export const paramsSchema = z.object({
  heading: text(28),
  items: z.array(text(28)).min(3).max(5),
  activeIndex: z.number().int().min(0).max(4),
}).strict().refine(p => p.activeIndex < p.items.length, {
  path: ["activeIndex"], message: "Select an existing chapter.",
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
