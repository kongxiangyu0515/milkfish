import { z } from "zod";
import spec from "./spec.json";

// The inspector supplies one string per line. API callers can pass numbers.
const fraction = z.union([z.number(), z.string().trim().min(1).transform(Number)])
  .pipe(z.number().min(0).max(1));

export const paramsSchema = z.object({
  chunks: z.array(z.string().trim().min(1)).max(12),
  cueFractions: z.union([
    z.array(fraction).max(13),
    // Clearing the inspector textarea leaves one empty line.
    z.tuple([z.string().trim().length(0)]).transform(() => [] as number[]),
  ]),
}).strict().refine(({ chunks, cueFractions: cues }) =>
  cues.length === 0 || (
    cues.length === chunks.length + 1 && cues[0] === 0 && cues.at(-1) === 1 &&
    cues.every((value, i) => i === 0 || value > cues[i - 1]!)
  ), {
    path: ["cueFractions"],
    message: "Supply strictly increasing boundaries from 0 to 1, one more than the number of phrases.",
  });

export type Params = z.input<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
