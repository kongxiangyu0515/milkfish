import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface Job {
  jobId: string;
  status: "queued" | "rendering" | "done" | "error";
  progress: number;
  stage: string;
  dir: string;
  file?: string;
  readers: number;
  retired?: boolean;
  removed?: boolean;
  timer?: NodeJS.Timeout;
  cleanup?: Promise<void>;
}

async function remove(path: string) {
  try {
    await rm(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return true;
  } catch (error) {
    console.warn("Temporary render file still in use", (error as NodeJS.ErrnoException).code);
    return false;
  }
}

// Own a directory from the start of upload until deletion actually succeeds.
// Retired directories remain in the budget even when Windows still holds a lock.
export class RenderJobs {
  private readonly jobs = new Map<string, Job>();
  private reserving = false;

  get(id: string) {
    const job = this.jobs.get(id);
    return job?.retired ? undefined : job;
  }

  async reserve(): Promise<Job | "busy" | "full"> {
    if (this.reserving || [...this.jobs.values()].some(job =>
      !job.retired && (job.status === "queued" || job.status === "rendering"))) return "busy";
    this.reserving = true;
    try {
      if (this.jobs.size >= 5) {
        const oldest = [...this.jobs.values()].find(job => !job.retired && !job.readers);
        if (oldest) await this.discard(oldest);
        if (this.jobs.size >= 5) return "full";
      }
      const dir = await mkdtemp(join(tmpdir(), "milkfish-"));
      const job: Job = { jobId: randomUUID(), dir, readers: 0, status: "queued", progress: 0, stage: "已排队" };
      this.jobs.set(job.jobId, job);
      return job;
    } finally {
      this.reserving = false;
    }
  }

  private schedule(job: Job, ms: number) {
    clearTimeout(job.timer);
    job.timer = setTimeout(() => void this.discard(job), ms);
    job.timer.unref();
  }

  finish(job: Job) {
    if (job.status === "error") {
      job.cleanup = remove(job.dir).then(removed => { job.removed = removed; });
      this.schedule(job, 5 * 60_000);
    } else {
      job.cleanup = readdir(job.dir).then(async names => {
        for (const name of names) {
          const path = join(job.dir, name);
          if (path !== job.file) await remove(path);
        }
      }).catch(error => console.warn("Render cleanup deferred", error.code));
      this.schedule(job, 60 * 60_000);
    }
  }

  async discard(job: Job) {
    clearTimeout(job.timer);
    job.retired = true;
    if (job.readers) return;
    await job.cleanup;
    if (job.removed || await remove(job.dir)) this.jobs.delete(job.jobId);
    else this.schedule(job, 60_000);
  }

  releaseReader(job: Job) {
    if (--job.readers === 0 && job.retired) void this.discard(job);
  }
}
