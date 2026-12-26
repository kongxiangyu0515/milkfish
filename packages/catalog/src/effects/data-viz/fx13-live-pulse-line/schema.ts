import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

export const paramsSchema = z.object({
  title: short(10),
  cycles: z.number().int().min(2).max(6),
  caption: short(10),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
