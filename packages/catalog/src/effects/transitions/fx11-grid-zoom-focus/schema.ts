import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  focus: z.enum(["center", "upper", "lower"]),
  columns: z.number().int().min(4).max(10),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
