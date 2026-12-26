import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

const rating = z.object({ label: short(8), value: z.number().finite().min(0).max(100000) }).strict();

export const paramsSchema = z.object({
  title: short(14),
  ratings: z.array(rating).length(5),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
