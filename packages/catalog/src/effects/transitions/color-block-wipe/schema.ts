import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  sceneALabel: z.string(),
  sceneBLabel: z.string(),
  direction: z.enum(["left-to-right","right-to-left","bottom-to-top"]),
  bandCount: z.number().finite().int().min(3).max(5),
  skewDeg: z.number().finite().int().min(0).max(18),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
