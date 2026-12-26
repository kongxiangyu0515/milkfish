import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  speaker: z.string().trim().min(1).max(8),
  corner: z.enum(["bottom-right", "bottom-left", "top-right"]),
  size: z.number().min(14).max(28),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
