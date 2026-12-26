import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  sceneALabel: z.string().trim().min(1),
  sceneBLabel: z.string().trim().min(1),
  chapterNumber: z.number().int().min(1).max(99),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
