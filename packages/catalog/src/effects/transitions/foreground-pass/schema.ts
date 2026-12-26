import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  direction: z.enum(["left-to-right", "right-to-left"]),
  edgeTilt: z.number().int().min(-25).max(25),
});

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
