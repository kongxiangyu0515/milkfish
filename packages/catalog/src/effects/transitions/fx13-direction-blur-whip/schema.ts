import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  direction: z.enum(["left", "right", "up", "down"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
