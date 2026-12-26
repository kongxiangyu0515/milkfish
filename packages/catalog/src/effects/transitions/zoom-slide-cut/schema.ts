import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  sceneALabel: z.string(),
  sceneBLabel: z.string(),
  direction: z.enum(["left","right","up","in"]),
  intensity: z.number().finite().min(0.5).max(2),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
