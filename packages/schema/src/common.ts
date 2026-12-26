import { z } from "zod";

export const text = z.string().trim().min(1);
export const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const localized = { name: text, nameZh: text, description: text, descriptionZh: text };
export const ms = z.number().finite().nonnegative();
export const fps = z.number().finite().positive();
