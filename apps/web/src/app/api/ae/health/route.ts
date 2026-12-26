import { acquireHost, denied, fail, json } from "../../../../lib/ae-api";
import { health } from "../../../../lib/ae-native";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const blocked = denied(request);
  if (blocked) return blocked;
  const deep = new URL(request.url).searchParams.get("probe") === "deep";
  const release = deep ? acquireHost() : undefined;
  if (deep && !release) return fail("BUSY", 409);
  const info = await health(deep).finally(release);
  const en = new URL(request.url).searchParams.get("lang") === "en";
  const message = info.available ? (en ? "After Effects is ready." : "本机动效引擎已就绪。")
    : (en ? "Check After Effects and aerender on this PC, or continue in browser mode."
      : "请检查本机动效软件和渲染器，或继续使用浏览器模式。");
  return json({ ...info, message });
}
