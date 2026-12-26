import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../app/api/companion/status/route";

const probe = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubGlobal("fetch", probe.mockReset());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function check(host: string, expected: unknown = { available: false }) {
  const request = new Request("http://localhost/api/companion/status", {
    headers: host ? { host } : {},
  });
  const response = await GET(request);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual(expected);
}

describe("local ShotCraft status", () => {
  it.each(["localhost", "LOCALHOST:3000", "127.0.0.1:8080"])("probes only the fixed target for %s", async (host) => {
    probe.mockResolvedValue(new Response("online"));
    await check(host, {
      available: true, name: "ShotCraft", url: "http://localhost:3001/",
      links: [
        { id: "studio", url: "http://localhost:3001/shotcraft-studio.html" },
        { id: "fancy", url: "http://localhost:3001/fancy-text-wall.html" },
        { id: "script", url: "http://localhost:3001/script-studio.html" },
        { id: "bakeoff", url: "http://localhost:3001/bakeoff.html" },
      ],
    });
    expect(probe).toHaveBeenCalledTimes(1);
    expect(probe).toHaveBeenCalledWith("http://127.0.0.1:3001/", expect.objectContaining({
      method: "GET", redirect: "error", cache: "no-store",
    }));
  });

  it("treats connection failures and HTTP errors as offline", async () => {
    probe.mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(new Response(null, { status: 503 }));
    await check("localhost");
    await check("localhost");
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it("aborts the probe after 500 ms", async () => {
    vi.useFakeTimers();
    probe.mockImplementation((_url, init) => new Promise((_resolve, reject) => {
      init!.signal!.addEventListener("abort", () => reject(new Error("timeout")));
    }));
    const result = check("127.0.0.1");
    const signal = probe.mock.calls[0]![1]!.signal!;
    await vi.advanceTimersByTimeAsync(499);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal.aborted).toBe(true);
    await result;
  });

  it("never probes on Vercel", async () => {
    vi.stubEnv("VERCEL", "1");
    await check("localhost:3000");
    expect(probe).not.toHaveBeenCalled();
  });

  it.each(["", "example.org", "localhost.example.org", "127.0.0.1@host", "[::1]", "localhost:3000/path"])(
    "skips missing, public and invalid hosts (%s)", async (host) => {
      await check(host);
      expect(probe).not.toHaveBeenCalled();
    },
  );
});
