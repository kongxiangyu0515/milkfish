import { z } from "zod";
import spec from "./spec.json";

export const paramsSchema = z.object({
  docTitle: z.string().trim().min(1),
  clause: z.string().trim().min(1),
  term: z.string().trim().min(1),
  note: z.string().trim().min(1),
}).strict();

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
