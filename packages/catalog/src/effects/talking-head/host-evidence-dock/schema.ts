import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  side: z.enum(["left", "right"]),
  evidenceLabel: z.string(),
}).strict();

export type Params = z.input<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
