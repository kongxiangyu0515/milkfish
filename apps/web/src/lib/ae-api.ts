import { BodyError, guard, readJson } from "./local-api";
import type { ZodType } from "zod";

export const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
export const fail = (code: string, status = 400) => json({ code }, status);

// Routes are bundled separately by Next. Share a single lease for launches
// of AfterFX/aerender, while keeping file probes and downloads responsive.
const shared = globalThis as typeof globalThis & { milkfishAeBusy?: boolean };
export function acquireHost() {
  if (shared.milkfishAeBusy) return;
  shared.milkfishAeBusy = true;
  return () => { shared.milkfishAeBusy = false; };
}

export function denied(request: Request) {
  const error = guard(request);
  if (error) return fail(error.status === 403 ? "LOCAL_ONLY" : "INVALID_REQUEST", error.status);
  const site = request.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin" && site !== "none") || process.env.VERCEL)
    return fail("LOCAL_ONLY", 403);
}

export async function body<T>(request: Request, schema: ZodType<T, any, unknown>) {
  const blocked = denied(request);
  if (blocked) return blocked;
  try { return schema.parse(await readJson(request)); }
  catch (e) { return fail("INVALID_REQUEST", e instanceof BodyError ? e.status : 400); }
}
