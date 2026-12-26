import { readFileSync, writeFileSync } from "node:fs";
import { directStoryboard, parseSubtitles, toStoryboardSpec } from "@milkfish/director";
import { productionBoard } from "./art";

const [srt, target, raw] = process.argv.slice(2);
if (!srt || !target) throw Error("Usage: npm run direct:srt -- source.srt board.json [audit.json]");
const transcript = parseSubtitles(readFileSync(srt, "utf8"));
const director = await directStoryboard(transcript, { domainPack: "finance-insurance" });
const board = toStoryboardSpec(director, { title: "金融保险口播", aspectRatio: "9:16", fps: 30 });
productionBoard(board);
writeFileSync(target, JSON.stringify(board, null, 2) + "\n");
if (raw) writeFileSync(raw, JSON.stringify(director, null, 2) + "\n");
console.log(director.domainPack, director.mode, director.shots.length, "beats,", board.shots.length, "effects");
