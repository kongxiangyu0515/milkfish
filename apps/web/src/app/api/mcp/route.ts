import { handleMcpHttpRequest } from "@milkfish/mcp-server";
import { REGISTRY } from "@milkfish/catalog/registry";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handler = (request: Request) => handleMcpHttpRequest(request, REGISTRY);
export {
  handler as GET,
  handler as POST,
  handler as DELETE,
  handler as OPTIONS,
};
