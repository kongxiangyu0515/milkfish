import { detectAvailableAsrProviders, toSrt, transcribe, type Domain, type Provider } from "@milkfish/asr-bridge";

interface WorkerRequest {
  action: "detect" | "transcribe";
  mediaPath?: string;
  domain?: Domain;
  allowCloud?: boolean;
}

async function main() {
  const raw = process.argv[2];
  if (!raw) throw Error("Missing worker payload");
  const req = JSON.parse(raw) as WorkerRequest;
  const availability = await detectAvailableAsrProviders(3500);

  if (req.action === "detect") {
    process.stdout.write(JSON.stringify({ ok: true, availability }) + "\n");
    return;
  }

  if (!req.mediaPath) throw Error("Missing mediaPath");
  const localReady = availability.find(
    (p) => p.available && p.provider !== "openai" && p.provider !== "vad-segments",
  );
  const cloudReady = availability.find((p) => p.available && p.provider === "openai");

  let selectedProvider: Provider = "vad-segments";
  if (localReady) {
    selectedProvider = localReady.provider;
  } else if (req.allowCloud && cloudReady) {
    selectedProvider = "openai";
  }

  const result = await transcribe(req.mediaPath, {
    provider: selectedProvider,
    domain: req.domain,
  });
  const srt = result.segments.length ? toSrt(result.segments) : "";
  process.stdout.write(
    JSON.stringify({
      ok: true,
      availability,
      result,
      srt,
    }) + "\n",
  );
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stdout.write(JSON.stringify({ ok: false, error: message }) + "\n");
  process.exitCode = 1;
});
