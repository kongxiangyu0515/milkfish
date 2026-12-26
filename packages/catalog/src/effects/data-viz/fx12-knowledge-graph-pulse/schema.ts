import { z } from "zod";
import spec from "./spec.json";
import { names, short } from "../fields";

export const paramsSchema = z.object({
  title: short(16),
  center: short(12),
  related: names(3, 6),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
