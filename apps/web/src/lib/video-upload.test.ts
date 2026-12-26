import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readUpload } from "./video-upload";

// Exercise the actual streaming parser at the byte boundary with small fixtures.
vi.mock("./local-api", async original => ({
  ...await original<typeof import("./local-api")>(), videoLimit: 12, jsonLimit: 2,
}));

describe("multipart byte boundaries", () => {
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), "milkfish-upload-")); });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

  const upload = (bytes: string, metadata = "{}", duplicate = false) => {
    const body = new FormData();
    body.append("request", metadata);
    body.append("video", new Blob([bytes]), "video.MP4");
    if (duplicate) body.append("video", new Blob([bytes]), "extra.mp4");
    const request = new Request("http://localhost", { method: "POST", body });
    return readUpload(request, join(dir, "source.video"));
  };

  it("streams exactly the allowed number of bytes", async () => {
    await expect(upload("0000ftypisom")).resolves.toEqual({});
    expect(await readFile(join(dir, "source.video"), "utf8")).toBe("0000ftypisom");
  });

  it("rejects even one extra byte of video or metadata", async () => {
    await expect(upload("0000ftypisom!")).rejects.toMatchObject({ status: 413 });
    await expect(upload("0000ftypisom", "{} ")).rejects.toMatchObject({ status: 413 });
  });

  it("rejects duplicate uploads", async () => {
    await expect(upload("0000ftypisom", "{}", true)).rejects.toMatchObject({ status: 400 });
  });
});
