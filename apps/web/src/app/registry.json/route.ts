import { REGISTRY, REGISTRY_V1 } from "@milkfish/catalog/registry";
export function GET(request: Request) {
  const v2 = new URL(request.url).searchParams.get("v") === "2";
  return Response.json(v2 ? REGISTRY : REGISTRY_V1, {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
