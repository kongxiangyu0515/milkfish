import { afterEach, describe, expect, it, vi } from "vitest";
import { readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { RenderJobs, type Job } from "./render-jobs";

vi.mock("node:fs/promises", async importOriginal => {
  const fs = await importOriginal<typeof import("node:fs/promises")>();
  return { ...fs, rm: vi.fn(fs.rm) };
});

describe("bounded render storage", () => {
  const jobs = new RenderJobs();
  const created: Job[] = [];
  async function reserve() {
    const job = await jobs.reserve();
    if (typeof job === "string") throw Error(job);
    created.push(job);
    return job;
  }
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    for (const job of created.splice(0)) {
      job.readers = 0;
      if (jobs.get(job.jobId)) await jobs.discard(job);
    }
  });

  it("evicts the oldest idle job, never the download in progress, and caps directories", async () => {
    for (let i = 0; i < 5; i++) {
      const job = await reserve();
      job.status = "done";
      jobs.finish(job);
    }
    const [first, second] = created;
    first!.readers++;
    const sixth = await reserve();
    expect(jobs.get(first!.jobId)).toBe(first);
    expect(jobs.get(second!.jobId)).toBeUndefined();
    await expect(readdir(second!.dir)).rejects.toMatchObject({ code: "ENOENT" });
    sixth.status = "done";
    for (const item of created) item.readers = 1;
    expect(await jobs.reserve()).toBe("full");
    await jobs.discard(first!);
    expect(jobs.get(first!.jobId)).toBeUndefined();
    expect(await readdir(first!.dir)).toEqual([]);
    jobs.releaseReader(first!);
    await vi.waitFor(async () => {
      await expect(readdir(first!.dir)).rejects.toMatchObject({ code: "ENOENT" });
    });
  });

  it("continues after a locked intermediate, keeps the output, and retries a locked directory", async () => {
    const job = await reserve();
    job.status = "done";
    job.file = join(job.dir, "movie.mp4");
    for (const name of ["a.video", "b.video", "movie.mp4"]) await writeFile(join(job.dir, name), name);
    const busy = Object.assign(Error("locked"), { code: "EBUSY" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(rm).mockRejectedValueOnce(busy);
    jobs.finish(job);
    await job.cleanup;
    const files = await readdir(job.dir);
    expect(files).toContain("movie.mp4");
    expect(files).toHaveLength(2);
    expect(rm).toHaveBeenCalledWith(expect.stringContaining(".video"),
      expect.objectContaining({ recursive: true, maxRetries: 5, retryDelay: 200 }));
    vi.useFakeTimers();
    vi.mocked(rm).mockRejectedValueOnce(busy);
    await jobs.discard(job);
    expect(await readdir(job.dir)).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(60000);
    await vi.waitFor(async () => {
      await expect(readdir(job.dir)).rejects.toMatchObject({ code: "ENOENT" });
    });
  });

  it("cleans failed output immediately and retains only its short-lived status", async () => {
    const job = await reserve();
    job.status = "error";
    vi.useFakeTimers();
    jobs.finish(job);
    await job.cleanup;
    await expect(readdir(job.dir)).rejects.toMatchObject({ code: "ENOENT" });
    expect(jobs.get(job.jobId)).toBe(job);
    await vi.advanceTimersByTimeAsync(300000);
    expect(jobs.get(job.jobId)).toBeUndefined();
  });
});
