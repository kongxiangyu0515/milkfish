import { z } from "zod";
import spec from "./spec.json";
import { names, short } from "../fields";

export const paramsSchema = z.object({
  title: short(18),
  inputs: names(2, 4),
  outputs: names(2, 4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
