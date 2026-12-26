import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  name: z.string().trim().min(1),
  role: z.string().trim().min(1),
  chapterTag: z.string().trim().min(1),
  position: z.enum(["left","right"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
