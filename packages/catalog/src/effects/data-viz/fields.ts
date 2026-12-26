import { z } from "zod";

export const short = (limit: number) => z.string().trim().min(1)
  .refine(value => Array.from(value).length <= limit, "Too many characters");

export const unique = (names: string[]) => new Set(names).size === names.length;
export const names = (min: number, max: number) =>
  z.array(short(12)).min(min).max(max).refine(unique, "Duplicate names");
export const series = (value = z.number().finite()) =>
  z.array(z.object({ label: short(8), value }).strict()).min(2).max(5)
    .refine(rows => unique(rows.map(row => row.label)), "Duplicate labels");

export const split = (s: string) => s.split(",").map(part => part.trim());
