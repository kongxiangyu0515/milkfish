import { z } from "zod";
import spec from "./spec.json";
import { short, split, unique } from "../../data-viz/fields";

export const paramsSchema = z.object({
  title: short(18),
  priceLabel: short(6),
  quantityLabel: short(6),
  note: short(12),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
