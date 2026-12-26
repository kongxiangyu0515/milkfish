import { z } from "zod";
import spec from "./spec.json";
import { short } from "../../data-viz/fields";

const coordinate = z.number().finite().min(0.2).max(0.8);
export const paramsSchema = z.object({
  direction: z.enum(["phone-web","web-phone"]),
  label: short(12),
  ax: coordinate, ay: coordinate, bx: coordinate, by: coordinate,
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
