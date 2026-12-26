import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

export const paramsSchema = z.object({
  title: short(18),
  left: short(8),
  right: short(8),
  middle: short(8),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);