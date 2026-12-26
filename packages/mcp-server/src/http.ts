import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { RegistrySnapshot } from "@milkfish/schema";
import { createMilkfishMcpServer } from "./server";

const ALLOWED_METHODS = "GET, POST, OPTIONS";

const corsHeaders = {
  Vary: "Origin",
  "Access-Control-Allow-Methods": ALLOWED_METHODS,
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "MCP-Session-Id, MCP-Protocol-Version",
};

// Only accept an HTTP(S) authority. URL alone also accepts paths, credentials,
// and normalizes alternative IP spellings into loopback addresses.
function parseOrigin(value: string) {
  const match = /^https?:\/\/(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::\d+)?$/i.exec(
    value,
  );
  if (!match) return;
  try {
    const parsed = new URL(value);
    if (parsed.hostname === match[1]!.toLowerCase()) return parsed;
  } catch {
    return;
  }
}

function allowedOrigin(request: Request, value: string) {
  const origin = parseOrigin(value);
  if (!origin) return false;
  if (["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
    return true;

  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const scheme =
    request.headers.get("x-forwarded-proto") ?? url.protocol.slice(0, -1);
  const deployment = parseOrigin(`${scheme}://${host}`);
  if (origin.origin === deployment?.origin) return true;

  return (process.env.MILKFISH_ALLOWED_ORIGINS ?? "")
    .split(",")
    .some(
      (entry) =>
        parseOrigin(entry.trim().replace(/\/$/, ""))?.origin === origin.origin,
    );
}

export async function handleMcpHttpRequest(
  request: Request,
  registry: RegistrySnapshot,
): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin !== null && !allowedOrigin(request, origin)) {
    return Response.json(
      { error: "Invalid or disallowed Origin" },
      { status: 403, headers: { Vary: "Origin" } },
    );
  }
  const cors = { ...corsHeaders, "Access-Control-Allow-Origin": origin ?? "*" };
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (
    request.method === "GET" &&
    !request.headers.get("accept")?.includes("text/event-stream")
  )
    return Response.json(
      {
        name: "milkfish",
        transport: "Streamable HTTP",
        method: "POST",
        stateless: true,
        sse: false,
      },
      { headers: cors },
    );
  if (request.method !== "POST")
    return new Response(null, {
      status: 405,
      headers: { ...cors, Allow: ALLOWED_METHODS },
    });
  const server = createMilkfishMcpServer(registry);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    for (const [key, value] of Object.entries(cors))
      response.headers.set(key, value);
    return response;
  } finally {
    await server.close();
  }
}
