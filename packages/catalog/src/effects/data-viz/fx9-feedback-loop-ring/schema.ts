import { z } from "zod";
import spec from "./spec.json";
import { short, unique } from "../fields";

export const paramsSchema = z.object({
  title: short(18),
  stages: z.array(short(8)).min(3).max(4).refine(unique, "Duplicate stages"),
  polarity: z.enum(["positive", "negative"]),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);