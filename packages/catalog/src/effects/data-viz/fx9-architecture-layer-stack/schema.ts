import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

const layer = z.string().trim().regex(/^[^\r\n]+$/).refine(value => Array.from(value).length <= 14);

export const paramsSchema = z.object({
  title: short(20),
  layers: z.array(layer).min(3).max(6),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
