import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  density: z.enum(["coarse", "fine"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
