import { acquireHost, body, fail, json } from "../../../../lib/ae-api";
import { inspectInput } from "../../../../lib/ae";
import { health, inspect, localFile } from "../../../../lib/ae-native";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = await body(request, inspectInput);
  if (input instanceof Response) return input;
  const template = await localFile(input.templatePath).catch(() => null);
  if (!template) return fail("INVALID_PATH");
  if (!(await health()).available) return fail("AE_UNAVAILABLE", 503);
  const release = acquireHost();
  if (!release) return fail("BUSY", 409);
  try { return json(await inspect(template)); }
  catch { return fail("INSPECT_FAILED", 502); }
  finally { release(); }
}
