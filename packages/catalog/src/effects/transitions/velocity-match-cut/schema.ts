import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  direction: z.enum(["left-to-right", "right-to-left"]),
  anchorY: z.number().min(0.2).max(0.8),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
