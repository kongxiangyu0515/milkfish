export const dynamic = "force-dynamic";

const url = "http://localhost:3001/";
const online = {
  available: true,
  name: "ShotCraft",
  url,
  links: [
    { id: "studio", url: url + "shotcraft-studio.html" },
    { id: "fancy", url: url + "fancy-text-wall.html" },
    { id: "script", url: url + "script-studio.html" },
    { id: "bakeoff", url: url + "bakeoff.html" },
  ],
} as const;

export type CompanionStatus = typeof online | { available: false };

function status(available: boolean) {
  return Response.json(available ? online : { available: false }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const host = request.headers.get("host") ?? "";
  if (process.env.VERCEL || !/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(host)) {
    return status(false);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 500);
  try {
    const response = await fetch("http://127.0.0.1:3001/", {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    // Only the headers are needed. Never relay the local response body.
    void response.body?.cancel().catch(() => {});
    return status(response.ok);
  } catch {
    return status(false);
  } finally {
    clearTimeout(timer);
  }
}
