import { z } from "zod";
import spec from "./spec.json";

const trend = z.enum(["up", "down", "flat"]);

export const paramsSchema = z.object({
  title: z.string().trim().min(1),
  cards: z.array(z.object({
    label: z.string().trim().min(1),
    value: z.string().trim().min(1),
    delta: z.string().trim().min(1),
    trend,
  }).strict()).length(4),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
