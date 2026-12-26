import { REGISTRY } from "@milkfish/catalog/registry";
import { renderEffectMarkdown } from "@milkfish/mcp-server";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const id = (await params).id.replace(/\.md$/, "");
  const entry = REGISTRY.effects.find((e) => e.spec.id === id);
  const headers = { "Access-Control-Allow-Origin": "*", Vary: "Accept" };
  if (!entry)
    return Response.json({ error: "Unknown effect" }, { status: 404, headers });
  if (
    new URL(request.url).searchParams.get("format") === "json" ||
    request.headers.get("accept")?.includes("application/json")
  )
    return Response.json(entry, { headers });
  return new Response(renderEffectMarkdown(entry, REGISTRY.palettes), {
    headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" },
  });
}
