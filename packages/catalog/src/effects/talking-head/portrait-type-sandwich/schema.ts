import { z } from "zod";
import spec from "./spec.json";

// The inspector supplies one string per line. API callers can pass numbers.
const fraction = z.union([z.number(), z.string().trim().min(1).transform(Number)])
  .pipe(z.number().min(0).max(1));

export const paramsSchema = z.object({
  title: z.string(),
  faceBox: z.tuple([fraction, fraction, fraction, fraction])
    .refine(([, , w, h]) => w > 0 && h > 0, "Face dimensions must be positive"),
}).strict();

export type Params = z.input<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
