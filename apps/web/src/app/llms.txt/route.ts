import { REGISTRY } from "@milkfish/catalog/registry";
import { renderLlmsTxt } from "@milkfish/mcp-server";
export function GET(request: Request) {
  // Next can supply an internal hostname in request.url after a rewrite.
  const origin = new URL(request.url);
  const host = request.headers.get("host");
  if (host && /^[a-z0-9.\-\[\]:]+$/i.test(host)) {
    origin.port = "";
    origin.host = host;
  }
  if (request.headers.get("x-forwarded-proto") === "https")
    origin.protocol = "https:";
  // Share tool descriptions and export formats with milkfish://llms.txt.
  const index = renderLlmsTxt(REGISTRY, origin.origin);
  return new Response(index, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
