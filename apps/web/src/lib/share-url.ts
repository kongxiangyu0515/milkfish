import { StoryboardSpecSchema, type StoryboardSpec } from "@milkfish/schema";

export function shareUrl(board: StoryboardSpec, href = location.href) {
  const url = new URL(href);
  let bytes = "";
  for (const n of new TextEncoder().encode(JSON.stringify(board)))
    bytes += String.fromCharCode(n);
  url.searchParams.set(
    "sb",
    btoa(bytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, ""),
  );
  return url.href;
}

export function readBoard(value: string): StoryboardSpec {
  const bytes = Uint8Array.from(
    atob(value.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  return StoryboardSpecSchema.parse(
    JSON.parse(new TextDecoder().decode(bytes)),
  );
}
