import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { join, resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { REGISTRY } from "@milkfish/catalog";
import { insuranceExample, parseAnnotatedScript, planStoryboardFromScript } from "@milkfish/planner";
import { ffmpeg, frames, scratch } from "./media";
import { render } from "./render";
import { tau, writeWave } from "./audio";

// Loop an original illustrated camera stand-in with a blinking, talking host.
function presenter(i: number) {
  const phase = i * tau / 60;
  const mouth = 6 + 15 * Math.sin(phase * 4) ** 2;
  const blink = i === 40 ? 0.1 : i === 39 || i === 41 ? 0.6 : 1;
  return renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
    <defs>
      <linearGradient id="studio" x2="0.9" y2="1"><stop stopColor="#446D79"/><stop offset="1" stopColor="#102333"/></linearGradient>
      <linearGradient id="skin"><stop stopColor="#E69773"/><stop offset=".8" stopColor="#FFCCA0"/></linearGradient>
      <linearGradient id="suit" x2="1" y2="1"><stop stopColor="#245067"/><stop offset="1" stopColor="#091E32"/></linearGradient>
    </defs>
    <rect width="1080" height="1920" fill="url(#studio)"/>
    <circle cx="1050" cy="235" r="420" fill="#91E1D2" opacity=".15"/>
    {Array.from({length: 8}, (_, j) => <rect key={j} x={j*46} y="0" width="21" height="1920" fill="#102739" opacity=".24"/>)}
    <path fill="#162E40" d="M826 714H1080V740H826ZM826 1084H1080V1110H826Z"/>
    {[0,1,2,3].map(j => <rect key={j} x={889+42*j} y={714-130-18*j} width="36" height={130+18*j} fill={["#DCA765","#3B8693","#E7D8C5","#20354A"][j]}/>)}
    <path fill="#408A80" d="M117 1100Q-70 850 30 767Q130 829 117 1100Q183 810 250 880Q242 1000 117 1100"/>
    <path fill="#D7B687" d="M22 1060H214L177 1230H56Z"/>
    <g transform={"translate(0 " + Math.sin(phase)*6 + ")"}>
      <path fill="url(#suit)" d="M0 1920L72 1190Q81 1065 218 1012L444 922H636L862 1012Q999 1065 1008 1190L1080 1920Z"/>
      <path fill="#FFF3D9" d="M373 951L459 906H621L707 951L540 1610Z"/>
      <path fill="#CE775A" d="M445 802H635V984L540 1065L445 984Z"/>
      <path fill="#1B6973" d="M480 1078L540 1036L600 1078L569 1131L608 1432L540 1598L472 1432L511 1131Z"/>
      <path fill="#FFFBE8" d="M445 912L540 1036L429 1141L377 956ZM635 912L540 1036L651 1141L703 956Z"/>
      <path fill="#335E71" d="M370 950L540 1610L201 1172L296 1132L221 1096ZM710 950L540 1610L879 1172L784 1132L859 1096Z"/>
      <g transform={"rotate(" + Math.sin(phase)*1.6 + " 540 890)"}>
        <ellipse cx="540" cy="547" rx="265" ry="301" fill="#102031"/>
        <ellipse cx="314" cy="674" rx="50" ry="73" fill="#DC8867"/>
        <ellipse cx="766" cy="674" rx="50" ry="73" fill="#FDB886"/>
        <path fill="url(#skin)" d="M314 528Q336 330 540 340Q750 345 766 528L750 702Q727 887 540 945Q353 887 330 702Z"/>
        <path fill="#142537" d="M310 662Q223 500 298 380Q342 287 467 251Q630 193 742 335Q817 376 774 610Q713 534 681 414Q585 518 367 516L333 661Z"/>
        <path fill="#253D4C" d="M292 450Q340 258 600 272Q475 290 397 399L518 367Q455 425 292 450"/>
        {[431,649].map(x => <g key={x} transform={"translate(" + x + " 631)"}>
          <path d="M-52 -59Q-6 -79 50 -57" stroke="#442D2D" strokeWidth="18" strokeLinecap="round" fill="none"/>
          <g transform={"scale(1 " + blink + ")"}>
            <ellipse rx="17" ry="26" fill="#262537"/><circle cx="6" cy="-9" r="5" fill="#fff"/>
          </g>
          <rect x="-85" y="-43" width="170" height="106" rx="40" fill="#CBFFFC" fillOpacity=".12" strokeWidth="11" stroke="#28354A"/>
        </g>)}
        <path d="M516 624H564" strokeWidth="11" stroke="#28354A"/>
        <path d="M538 664L516 722L553 726" fill="none" stroke="#CA735A" strokeWidth="9" strokeLinecap="round"/>
        <path d={"M465 777 Q540 " + (793-mouth) + " 615 777Q540 " + (809+mouth*3) + " 465 777"} fill="#823836"/>
      </g>
    </g>
    <rect width="1080" height="134" fill="#0B202D" opacity=".84"/>
    <circle cx="83" cy="69" r="12" fill="#56E6C1"/>
    <text x="117" y="83" fill="#E4FFF8" fontSize="38" fontFamily="Microsoft YaHei, sans-serif" fontWeight="700">模拟口播  /  数据仅供演示</text>
    {Array.from({length: 17}, (_, j) => {
      const bar = 10 + 44*Math.sin(phase*4+j*0.8)**2;
      return <rect key={j} x={793+j*12} y={68-bar/2} width="6" height={bar} rx="3" fill="#56E6C1"/>;
    })}
  </svg>);
}

const prefix = resolve("outputs/codex/v2-1");
const video = prefix + "-source.mp4", out = prefix + "-insurance.mp4";
const board = planStoryboardFromScript({
  settings: { title: "保险口播 · 模拟数据", paletteId: "finance-terminal", fps: 30, aspectRatio: "9:16" },
  recipeId: "insurance-talk", beats: parseAnnotatedScript(insuranceExample),
}, REGISTRY);
board.shots[2]!.params!.heading = "收益总览 · 模拟数据";
board.shots[3]!.params!.heading = "三种分红 · 类比示意";
await scratch(video, async dir => {
  const pattern = await frames(dir, 60, presenter);
  const wav = join(dir, "source.wav");
  writeWave(wav, 16500, t => {
    const cycle = tau * 115*t + 3*Math.sin(tau*1.4*t);
    const pulse = Math.sin(tau*2*t)**2 * (0.5 + 0.5*Math.sin(tau*0.55*t)**2);
    return pulse * (0.09*Math.sin(cycle) + 0.08*Math.sin(2*cycle) + 0.035*Math.sin(5*cycle));
  });
  ffmpeg("-framerate", "30", "-i", pattern, "-i", wav, "-vf", "loop=loop=8:size=60:start=0", "-t", "16.5",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "aac", video);
});
writeFileSync(prefix + "-storyboard.json", JSON.stringify(board, null, 2) + "\n");
await render(board, video, out, prefix + "-alpha.mov");
ffmpeg("-i", out, "-vf", "select='eq(n,35)+eq(n,105)+eq(n,260)+eq(n,438)',scale=405:720,tile=4x1",
  "-frames:v", "1", prefix + "-mp4-qa-sheet.png");
