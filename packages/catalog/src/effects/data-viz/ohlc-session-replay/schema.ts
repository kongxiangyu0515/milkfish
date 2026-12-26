import { z } from "zod";
import spec from "./spec.json";
import { short, split } from "../fields";

const candle = short(48).refine(row => {
  const parts = split(row);
  if (parts.length !== 4 || !parts.every(s => /^\d+(?:\.\d+)?$/.test(s) && Number.isFinite(Number(s)))) return false;
  const [o,h,l,c] = parts.map(Number) as [number,number,number,number];
  return l <= Math.min(o,c) && Math.max(o,c) <= h;
}, "Expected open,high,low,close within the trading range");

export const paramsSchema = z.object({
  ticker: short(12),
  bars: z.array(candle).min(3).max(12),
  focus: z.number().int().min(0).max(11),
  convention: z.enum(["cn","global"]),
}).strict().refine(p => p.focus < p.bars.length, "Missing focus candle");

export type Params = z.infer<typeof paramsSchema>;
export const defaultParams = paramsSchema.parse(spec.defaultParams);
