import { exportHybridDraft, HybridError, hybridRequestSchema } from "@milkfish/jianying-cua";
import { acquireHost, body, fail, json } from "../../../../lib/ae-api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = await body(request, hybridRequestSchema);
  if (input instanceof Response) return input;
  const release = input.renderAe ? acquireHost() : () => {};
  if (!release) return fail("BUSY", 409);
  try {
    return json(await exportHybridDraft(input));
  } catch (error) {
    if (error instanceof HybridError) return fail(error.message, error.status);
    return fail("EXPORT_FAILED", 400);
  } finally {
    release();
  }
}
