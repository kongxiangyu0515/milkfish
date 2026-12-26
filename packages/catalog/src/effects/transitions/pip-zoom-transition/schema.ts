import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  sceneALabel: z.string().trim().min(1),
  sceneBLabel: z.string().trim().min(1),
  corner: z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
