import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { detectAvailableAsrProviders } from "./detect.js";
import { glossaries, type Domain } from "./glossary.js";
import { transcribe, type TranscribeOptions } from "./providers.js";
import { toSrt } from "./srt.js";

const usage = "asr-bridge detect | transcribe <media> [--provider auto|faster-whisper|funasr|whisper|whisper.cpp|openai|vad-segments] [--domain finance-insurance|ai-creator] --out <file.srt>";

export async function main(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    provider: { type: "string" }, domain: { type: "string" }, out: { type: "string" },
    help: { type: "boolean", short: "h" },
  } });
  const [command, media] = positionals;
  if (values.help) return console.log(usage);
  if (command === "detect" && positionals.length === 1)
    return console.log(JSON.stringify(await detectAvailableAsrProviders(), null, 2));
  const { domain, provider, out } = values;
  if (command !== "transcribe" || positionals.length !== 2 || !media || !out || !/\.srt$/i.test(out)
    || (domain !== undefined && !Object.hasOwn(glossaries, domain))
    || (provider !== undefined && !["auto", "faster-whisper", "funasr", "whisper", "whisper.cpp", "openai", "vad-segments"].includes(provider)))
    throw Error(usage);
  const json = out.slice(0, -4) + ".json";
  if ([out, json].some(file => resolve(file).toLowerCase() === resolve(media).toLowerCase()))
    throw Error("Output would overwrite input");
  const result = await transcribe(media, {
    domain: domain as Domain | undefined, provider: provider as TranscribeOptions["provider"],
  });
  const srt = toSrt(result.segments);
  await writeFile(out, srt, "utf8");
  await writeFile(json, JSON.stringify(result, null, 2) + "\n", "utf8");
  if (result.provider === "vad-segments") console.error("仅检测有声区间，未生成听写文本。");
  console.log(JSON.stringify({ provider: result.provider, segments: result.segments.length, out, json }));
}
