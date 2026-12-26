import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);
export async function run(file: string, args: string[], timeout = 30 * 60_000, env = process.env) {
  try {
    return await execute(file, args, {
      shell: false, windowsHide: true, timeout, killSignal: "SIGKILL",
      maxBuffer: 16 * 1024 * 1024, encoding: "utf8", env,
    });
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { killed?: boolean };
    throw Error(file + " failed (" + (e.killed ? "timeout or output limit" : e.code ?? "unknown") + ")");
  }
}
