import { z } from "zod";
import spec from "./spec.json";
import { short } from "../fields";

export const paramsSchema = z.object({
  title: short(16),
  dates: z.array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)).min(3).max(5),
  events: z.array(short(16)).min(3).max(5),
}).strict().refine(({dates, events}) => dates.length === events.length &&
  dates.every((date, i) => !i || date > dates[i-1]!),
  "Pair each event with a strictly increasing YYYY-MM date");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
