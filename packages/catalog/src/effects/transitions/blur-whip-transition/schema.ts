import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  sceneALabel: z.string().trim().min(1),
  sceneBLabel: z.string().trim().min(1),
  direction: z.enum(["left", "right"]),
  intensity: z.number().finite().min(0.5).max(2),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
