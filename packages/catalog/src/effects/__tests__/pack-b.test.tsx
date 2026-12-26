import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EffectRegistryEntrySchema, PaletteSpecSchema, type AspectRatio } from "@milkfish/schema";
import { getViewport, type EffectModule } from "../../core";
import neutral from "../../palettes/wireframe-neutral.json";
import consolePalette from "../../palettes/mint-console.json";
import kpi from "../data-viz/kpi-counter-card";
import bars from "../data-viz/bar-compare-chart";
import flow from "../data-viz/step-flow-cards";
import ring from "../data-viz/donut-metric-ring";
import wipe from "../transitions/color-block-wipe";
import zoom from "../transitions/zoom-slide-cut";
import trend from "../data-viz/trend-knee-pin";
import sector from "../data-viz/sector-pullout";
import velocity from "../transitions/velocity-match-cut";
import foreground from "../transitions/foreground-pass";
import ohlc from "../data-viz/ohlc-session-replay";
import bridge from "../data-viz/macro-contribution-bridge";
import duel from "../data-viz/spec-row-duel";
import budget from "../data-viz/budget-score-frontier";
import podium from "../data-viz/model-benchmark-podium";
import handoff from "../transitions/device-anchor-handoff";
import funnel from "../data-viz/funnel-dropoff-bars";
import timeline from "../data-viz/timeline-milestone-track";
import shutter from "../transitions/split-shutter-reveal";
import iris from "../transitions/iris-focus-wipe";
import radar from "../data-viz/radar-capability-web";
import mosaic from "../transitions/grid-mosaic-wipe";
import pricing from "../data-viz/tier-pricing-matrix";
import ribbon from "../transitions/diagonal-ribbon-wipe";
import film from "../transitions/film-flash-cut";
import podcast from "../../templates/podcast-clip-vertical.json";

const palette = PaletteSpecSchema.parse(neutral);
const alternate = PaletteSpecSchema.parse(consolePalette);
const ratios = ["16:9","9:16","1:1"] as const;

function verify<P>(effect: EffectModule<P>) {
  const { spec, adapters, Preview, defaultParams, paramsSchema } = effect;
  const { timing } = spec;
  function frame(fraction: number, aspectRatio: AspectRatio, durationMs = timing.defaultDurationMs, params = defaultParams, colors = palette) {
    return renderToStaticMarkup(
      <Preview timeMs={fraction*durationMs} {...{ durationMs, timing, aspectRatio, palette: colors, params }} />
    );
  }

  describe(spec.id, () => {
    it("uses phase timing and palette paints throughout the preview source", () => {
      const code = readFileSync(new URL(`../${spec.category}/${spec.id}/Preview.tsx`, import.meta.url), "utf8");
      expect(code).toMatch(/resolvePhaseProgress\s*\(/);
      expect(code).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i);
      expect(code).not.toMatch(/\b(?:fill|stroke|stopColor|color)\s*[:=]\s*\{?\s*["'`](?!(?:none|transparent|currentColor)["'`])[a-z]+["'`]/i);
      expect(code).not.toMatch(/Math\.random|Date\.now|requestAnimationFrame|setInterval|@keyframes/);
    });

    it("matches the registry contract and inspector defaults", () => {
      EffectRegistryEntrySchema.parse({ spec, adapters, sourcePath: spec.id });
      expect(paramsSchema.parse(spec.defaultParams)).toEqual(defaultParams);
      expect(Object.fromEntries(spec.paramFields.map(f => [f.key, f.defaultValue]))).toEqual(defaultParams);
    });

    for (const ratio of ratios) {
      it(`recolors every painted element on ${ratio} without changing geometry`, () => {
        const paints = /(?:fill|stroke|stop-color)="([^"]+)"/g;
        for (const t of [0,.3,.5,.7,.85,1]) {
          const first = frame(t,ratio);
          const second = frame(t,ratio,undefined,defaultParams,alternate);
          expect(second.replace(paints,"")).toEqual(first.replace(paints,""));
          for (const [,paint] of second.matchAll(paints)) {
            expect([...Object.values(alternate.tokens),"none","transparent","currentColor"]).toContain(paint);
          }
        }
      });
      describe.each([timing.minDurationMs,timing.defaultDurationMs,timing.maxDurationMs])(`${ratio} %i ms`, duration => {
        const scale = timing.stretchMode === "scale" ? duration/timing.defaultDurationMs : 1;
        const start = timing.enterMs*scale/duration;
        const end = 1-timing.exitMs*scale/duration;
        const step = 1000/timing.fps/duration;
        const samples = [0,0.3,0.5,0.7,1,start,end,start/2,start+(end-start)/4,end-(end-start)/4,(1+end)/2];
        if (spec.category === "transitions") samples.push(0.5-step,0.5+step);
        it.each(samples)("at %s", fraction => {
          const svg = frame(fraction, ratio, duration);
          expect(svg).toMatch(/^<svg\b/);
          expect(svg).toContain(`viewBox="${getViewport(ratio).viewBox}"`);
          expect(svg).not.toMatch(/NaN|undefined|Infinity/);
          expect(frame(fraction, ratio, duration)).toBe(svg);
          for (const [,paint] of svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)) {
            expect([...Object.values(palette.tokens), "none"]).toContain(paint);
          }
        });
      });
    }

    it("moves during entrance and respects duration stretching", () => {
      const t = timing.enterMs / 2;
      const initial = frame(t/timing.defaultDurationMs, "1:1");
      expect(initial).not.toBe(frame(0, "1:1"));
      const duration = timing.maxDurationMs;
      const fraction = t/(timing.stretchMode === "hold" ? duration : timing.defaultDurationMs);
      expect(frame(fraction, "1:1", duration)).toBe(initial);
    });

    if (spec.category === "transitions") {
      it("opens on A and closes on B", () => {
        expect(frame(0,"9:16")).toContain("SCENE A");
        expect(frame(1,"9:16")).toContain("SCENE B");
      });
    }
  });
  return frame;
}

const count = verify(kpi);
const chart = verify(bars);
const chain = verify(flow);
const dial = verify(ring);
const strips = verify(wipe);
const push = verify(zoom);
const line = verify(trend);
const pie = verify(sector);
const match = verify(velocity);
const pass = verify(foreground);

const candles = verify(ohlc);
const waterfall = verify(bridge);
const table = verify(duel);
const scatter = verify(budget);
const ranking = verify(podium);
const device = verify(handoff);
const conversion = verify(funnel);
const historyFrame = verify(timeline);
const blades = verify(shutter);
const aperture = verify(iris);
const web = verify(radar);
const tiles = verify(mosaic);
const plans = verify(pricing);
const sweep = verify(ribbon);
const flash = verify(film);
const wave = [ohlc,bridge,duel,budget,podium,handoff,funnel,timeline,shutter,iris,radar,mosaic,pricing,ribbon,film] as const;
const expected = [
  [400,3400,300,4100,2200,10000,"hold"],
  [400,3000,300,3700,1900,9500,"hold"],
  [400,3600,300,4300,2300,10000,"hold"],
  [400,2600,300,3300,1700,8500,"hold"],
  [400,4000,400,4800,2600,12000,"scale"],
  [400,200,400,1000,600,2400,"scale"],
  [400,3200,350,3950,2000,9500,"hold"],
  [400,3400,350,4150,2200,10000,"scale"],
  [350,150,350,850,500,2200,"scale"],
  [350,150,350,850,500,2200,"scale"],
  [420,3400,350,4170,2200,10000,"hold"],
  [350,150,350,850,500,2200,"scale"],
  [400,3400,350,4150,2200,10000,"hold"],
  [320,160,320,800,450,2000,"scale"],
  [180,140,180,500,400,1800,"scale"],
];
wave.forEach(({spec,paramsSchema,defaultParams},i) => {
  it(`${spec.id} freezes phase lengths and requires exactly the declared fields`, () => {
    const t = spec.timing;
    expect([t.fps,t.enterMs,t.holdMs,t.exitMs,t.defaultDurationMs,t.minDurationMs,t.maxDurationMs,t.stretchMode])
      .toEqual([30,...expected[i]!]);
    expect(paramsSchema.safeParse({...defaultParams,extra:true}).success).toBe(false);
    for (const key of Object.keys(defaultParams)) {
      expect(paramsSchema.safeParse({...defaultParams,[key]:undefined}).success).toBe(false);
    }
  });
});

it("rejects inconsistent data before drawing", () => {
  const invalid = [
    [{focus:3},{bars:Array(3).fill("1,2,0,3")},{bars:Array(3).fill("1,,0,1")},
      {bars:Array(3).fill("1,2,-1,1")}],
    [{changes:[{label:"A",value:1},{label:" A",value:2}]},{start:Infinity}],
    [{products:["A","A"]},{rows:["A,h,1,2,min","A,g,3,4,max"]},{rows:["A,h,,2,min","B,g,3,4,max"]}],
    [{budget:-1},{scores:[{label:"A",value:90},{label:"B",value:99}]}],
    [{results:["0,1","0,1","101,1"]},{results:["1","2","3"]},{results:["1,2","3,4"]}],
    [{ax:.19},{by:.81},{direction:"invalid"}],
    [[0,0,0],[10,11,8],[10,5,-1],[10,5],[10,9,8,7,6,5],[10,3.5,2]].map(values =>
      ({stages:values.map((value,i)=>({label:String(i),value}))})),
    [{dates:[...timeline.defaultParams.dates].reverse()},{events:["A","B","C"]},
      {dates:["2020-13",...timeline.defaultParams.dates.slice(1)]}],
    [{orientation:"diagonal"}],
    [{anchorX:-1},{anchorY:101},{anchorX:NaN}],
    [{baseline:radar.defaultParams.baseline.slice(1)},
      ...[{label:"Other"},{label:radar.defaultParams.candidate[1]!.label},{value:101},{value:-1},{value:2.5}]
        .map(patch=>({candidate:[{...radar.defaultParams.candidate[0],...patch},...radar.defaultParams.candidate.slice(1)]}))],
    [{direction:"random"}],
    [{tiers:["A","B"," A"]},{prices:["A","B"]},{features:["A","A","C"]},
      {included:["100","12","111"]},{recommended:0},{recommended:4},{recommended:1.5}],
    [{direction:"down"},{angle:9},{angle:41},{angle:NaN}],
    [{intensity:0},{intensity:1.01},{intensity:NaN},{intensity:"1"}],
  ];
  wave.forEach((effect,i) => {
    for (const patch of invalid[i]!) {
      expect(effect.paramsSchema.safeParse({...effect.defaultParams,...patch}).success).toBe(false);
    }
  });
});

it("provides per-tool instructions and CSS/GSAP timing hints", () => {
  for (const { adapters } of wave) {
    for (const recipe of Object.values(adapters)) {
      expect(recipe.keyParameters.css_gsap).toMatch(/hold|center/i);
      expect(recipe.steps.length).toBeGreaterThanOrEqual(4);
    }
  }
});

it("supports flat candles, trading conventions and signed changes crossing zero", () => {
  const invalid = candles(.8,"16:9",undefined,{...ohlc.defaultParams,bars:Array(3).fill("1,2,-1,1")});
  expect(invalid).toContain(">No data<");
  expect(invalid).not.toContain("<path");
  const flat = candles(.8,"9:16",undefined,{...ohlc.defaultParams,bars:Array(3).fill("2,2,2,2")});
  expect(flat).toContain("O  2");
  expect(flat).not.toMatch(/NaN|Infinity/);
  expect(candles(.8,"1:1")).not.toEqual(candles(.8,"1:1",undefined,{...ohlc.defaultParams,convention:"global"}));
  expect(waterfall(.83,"16:9")).toContain(">2.2%<");
  const changes = [{label:"A",value:-5},{label:"B",value:0}];
  expect(waterfall(.83,"9:16",undefined,{...bridge.defaultParams,changes})).toContain(">-3%<");
});

it("marks the higher endurance and lower weight in opposite columns", () => {
  for (const ratio of ratios) {
    const cells = table(.85,ratio).split(/<g opacity="1" transform="translate\(/).slice(1);
    expect(cells.map(cell => cell.includes(">✓<"))).toEqual([true,false,false,true]);
    expect(cells.map(cell => cell.match(/>(\d+)<\/tspan>/)?.[1])).toEqual(["12","10","185","170"]);
  }
});

it("preserves tied rows and highlights every affordable leader by name", () => {
  const tied = table(.85,"1:1",undefined,{...duel.defaultParams,rows:["A,h,2,2,min","B,g,2,3,max"]});
  expect(tied.match(/>≈</g)).toHaveLength(2);
  expect(tied.match(/>✓</g)).toHaveLength(1);
  const params = budget.defaultParams;
  expect(scatter(.8,"16:9").match(/[^<>]*进阶[^<>]*<\/tspan><\/text><text[^>]*>✓</g)).toHaveLength(1);
  expect(scatter(.8,"1:1",undefined,{...params,budget:0})).toContain("预算内无选项");
  expect(scatter(.8,"1:1",undefined,{...params,scores:[...params.scores].reverse()})).toBe(scatter(.8,"1:1"));
  const same = scatter(.8,"9:16",undefined,{...params,prices:params.prices.map(p=>({...p,value:100})),
    scores:params.scores.map(p=>({...p,value:80}))});
  expect(same).toContain(">1/2/3<");
  expect(same.match(/>✓</g)).toHaveLength(3);
});

it("shares first and skips second when means tie", () => {
  function order(svg: string) {
    return svg.split('<g transform="translate(0 ').slice(1).map(row => ({
      y: parseFloat(row), model: row.match(/>([甲乙丙])<\/tspan>/)?.[1],
      mean: row.match(/>(\d+\.\d\d)<\/tspan>/)?.[1], star: row.includes(">★<"),
    })).sort((a,b) => a.y-b.y);
  }
  const ranked = order(ranking(.85,"16:9"));
  expect(ranked[0]).toMatchObject({model:"乙",mean:"88.00",star:true});
  expect(ranked[0]!.y).toBeLessThan(ranked[1]!.y);
  const svg = ranking(.85,"1:1",undefined,{...podium.defaultParams,results:["80,90","90,80","60,60"]});
  const tied = order(svg);
  expect(tied.map(d => d.model)).toEqual(["甲","乙","丙"]);
  expect(tied[0]!.y).toBeLessThan(tied[1]!.y);
  expect(svg.match(/>★</g)).toHaveLength(2);
  expect(svg).toMatch(/opacity="1">3<\/text>/);
});

for (const ratio of ratios) {
  it(`holds one centered project across both device cuts in ${ratio}`, () => {
    for (const direction of ["phone-web","web-phone"] as const) {
      for (const duration of [600,1000,2400]) {
        const {width,height} = getViewport(ratio);
        const scale = Math.min(width,height)/1000;
        for (const t of [0,1]) {
          const endpoint = device(t,ratio,duration,{...handoff.defaultParams,direction,ax:.2,ay:.8,bx:.8,by:.2});
          expect(endpoint).toContain('<g opacity="1"><rect');
          expect(endpoint).toContain(direction.split("-")[t]!.toUpperCase());
          expect(endpoint.match(/项目A/g)).toHaveLength(1);
          const slot = endpoint.match(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="90" rx="18" fill="none"/)!;
          const card = endpoint.match(/data-anchor="" transform="translate\(([^ ]+) ([^)]+)\)/)!;
          expect(Number(card[1])).toBeCloseTo(Number(slot[1])+Number(slot[3])/2);
          expect(Number(card[2])).toBeCloseTo(Number(slot[2])+45);
        }
        const frames = [-1,0,1].map(i => device(.5+i*1000/30/duration,ratio,duration,{...handoff.defaultParams,direction}));
        expect(frames[0]).toContain("SCENE A");
        expect(frames[1]).toContain("SCENE B");
        for (const svg of frames) {
          expect(svg).toContain('<g opacity="0"><rect');
          expect(svg).toContain(`data-anchor="" transform="translate(${width/scale/2} ${height/scale/2})"`);
          expect(svg.match(/data-anchor=/g)).toHaveLength(1);
          expect(svg.split("data-anchor=")[1]).toEqual(frames[0]!.split("data-anchor=")[1]);
          expect(svg).toContain('width="260" height="90"');
        }
      }
    }
  });
}

for (const ratio of ratios) {
  const { width, height } = getViewport(ratio);
  const scale = Math.min(width,height)/1000;
  const w = width/scale, h = height/scale;

  it(`uses a common funnel scale and prior-stage denominators on ${ratio}`, () => {
    const render = (counts: number[]) => conversion(.85,ratio,undefined,{
      title:"Test", stages:counts.map((value,i) => ({label:String(i),value})),
    });
    const svg = render([100,80,40]);
    const widths = [...svg.matchAll(/<rect [^>]*?width="([^"]+)"[^>]*fill-opacity="0.36"/g)];
    expect(widths).toHaveLength(3);
    [1,.8,.4].forEach((p,i) => expect(Number(widths[i]![1])).toBeCloseTo(w*.44*p));
    for (const label of ["−20.0%","−50.0%","40.0%"]) expect(svg).toContain(`>${label}<`);
    const zero = render([10,10,0,0]);
    expect(zero).toContain(">—<");
    expect(zero).toContain(">−100.0%<");
    expect(zero).not.toMatch(/NaN|Infinity/);
    const tiny = render([10000,9999,1]);
    expect(tiny).toContain(">↓ &lt;0.1%<");
    expect(tiny).toContain(">↓ &gt;99.9%<");
    expect(tiny).not.toContain("−0.0%");
    expect(render([1,2,3])).toContain(">No data<");
  });

  it(`advances one dated card at a time on ${ratio}`, () => {
    for (const n of [3,5]) {
      const dates = Array.from({length:n},(_,i) => `2025-0${i+1}`);
      const events = dates.map((_,i) => "Event"+i);
      for (const i of events.keys()) {
        const fraction = (400 + 3400*(.82*i/(n-1)+.02))/4150;
        const svg = historyFrame(fraction,ratio,undefined,{title:"Track",dates,events});
        expect(svg.match(/Event\d/g)).toEqual([events[i]]);
        expect(svg.match(/2025-0\d/g)).toHaveLength(n+1);
        const spine = svg.match(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/)!;
        expect(spine[1] === spine[3]).toBe(ratio === "9:16");
        expect(spine[2] === spine[4]).toBe(ratio !== "9:16");
      }
    }
  });

  it(`covers the entire splice for either blade axis and off-center irises on ${ratio}`, () => {
    for (const duration of [500,850,2200]) {
      const delta = 1000/30/duration;
      for (const t of [.5-delta,.5,.5+delta]) {
        const scene = t < .5 ? "SCENE A" : "SCENE B";
        for (const orientation of ["horizontal","vertical"] as const) {
          const svg = blades(t,ratio,duration,{orientation});
          const [length,span] = orientation === "vertical" ? [h,w] : [w,h];
          expect(svg.match(/SCENE [AB]/g)).toEqual([scene]);
          expect(svg.split(`<rect width="${length/2+1}" height="${span}"`)).toHaveLength(3);
          expect(svg.includes("matrix(0 1 1 0 0 0)")).toBe(orientation === "vertical");
        }
        for (const anchor of [{anchorX:0,anchorY:100},{anchorX:73,anchorY:28}]) {
          const svg = aperture(t,ratio,duration,anchor);
          expect(svg.match(/SCENE [AB]/g)).toEqual([scene]);
          expect(svg).toContain(`d="M0 0H${w}V${h}H0Z"`);
          expect(svg).toContain(`translate(${w*anchor.anchorX/100} ${h*anchor.anchorY/100})`);
        }
      }
    }
    for (const t of [0,1]) {
      expect(aperture(t,ratio)).not.toContain("evenodd");
      expect(blades(t,ratio)).toBe(aperture(t,ratio));
    }
    for (const t of [.2,.8]) expect(aperture(t,ratio)).toContain("H0ZM");
  });
}

for (const ratio of ratios) {
  it(`aligns scores by label and visits each radar axis on ${ratio}`, () => {
    const params = radar.defaultParams;
    const reversed = {...params,candidate:[...params.candidate].reverse()};
    for (const duration of [2200,4170,10000]) {
      params.baseline.forEach(({label,value},i) => {
        const t = (420+(duration-770)*(i+.5)/5)/duration;
        const svg = web(t,ratio,duration,reversed);
        expect(svg).toEqual(web(t,ratio,duration));
        expect(svg.split(`>${label}</tspan>`)).toHaveLength(3);
        expect(svg).toContain(`>${value}</text>`);
        expect(svg).toContain(`>${params.candidate[i]!.value}</text>`);
        expect(svg.match(/<line /g)).toHaveLength(5);
      });
    }
  });

  it(`keeps eight-character side labels clear of full-score radar markers on ${ratio}`, () => {
    const scores = Array.from({length:5},(_,i)=>({label:`能力测试维度甲${i}`,value:100}));
    const svg = web(.5,ratio,undefined,{title:"Radar",baseline:scores,candidate:scores});
    const labels = [...svg.matchAll(/<text text-anchor="middle" font-size="([^"]+)"><tspan x="([^"]+)"[^>]*>([^<]+)<\/tspan><tspan[^>]*>([^<]+)<\/tspan>/g)];
    const points = [...svg.matchAll(/<circle cx="([^"]+)"/g)];
    const {width,height} = getViewport(ratio);
    const w = width*1000/Math.min(width,height);
    for (const i of [1,4]) {
      const label = labels.find(m => m[3]!+m[4]! === scores[i]!.label)!;
      const half = Number(label[1])*Math.max(label[3]!.length,label[4]!.length)/2;
      const x = Number(label[2]);
      expect(Math.abs(x-Number(points[i]![1]))).toBeGreaterThan(half+16);
      expect(x-half).toBeGreaterThan(w*.05);
      expect(x+half).toBeLessThan(w*.95);
    }
  });

  it(`expands radar vertices from center to the correct guide on ${ratio}`, () => {
    const scores = (value:number) => radar.defaultParams.baseline.map(({label})=>({label,value}));
    const params = {title:"Radar",baseline:scores(40),candidate:scores(100)};
    const polygons = (hold:number) => [...web((420+3400*hold)/4170,ratio,4170,params)
      .matchAll(/<polygon points="([^"]+)"/g)].map(match=>match[1]!);
    const start = polygons(0), middle = polygons(.125), final = polygons(.25);
    expect(final).toHaveLength(7);
    expect(final[5]).toBe(final[1]);
    expect(final[6]).toBe(final[4]);
    expect(new Set(start[6]!.split(" ")).size).toBe(1);
    const top = (points:string[]) => parseFloat(points[6]!.split(",")[1]!);
    expect(top(middle)).toBeCloseTo(top(start)+.875*(top(final)-top(start)));
    expect(web(.5,ratio,4170,{...params,candidate:[]})).toContain(">No data<");
  });

  for (const direction of ["top-left","bottom-right"] as const) {
    it(`sweeps diagonal tiles from ${direction} with a sealed splice on ${ratio}`, () => {
      const {width,height} = getViewport(ratio);
      const scale = Math.min(width,height)/1000;
      const cols = ratio === "9:16" ? 3 : 4;
      const tw = width/scale/cols, th = height/scale/(12/cols);
      const cells = (svg:string) => [...svg.matchAll(/<g transform="translate\(([^ ]+) ([^)]+)\) scale\(([^)]+)\)" opacity="([^"]+)"/g)]
        .map(m=>m.slice(1).map(Number));
      for (const duration of [500,850,2200]) {
        const frame = (t:number) => tiles(t,ratio,duration,{direction});
        for (const t of [0,1]) expect(cells(frame(t))).toHaveLength(0);
        const early = frame(.15*350/850);
        const leading = cells(early);
        expect(leading).toHaveLength(3);
        expect(early).toContain(`stroke="${palette.tokens.accent}"`);
        if (direction === "bottom-right") leading.reverse();
        expect(leading[0]![2]).toBeGreaterThan(leading[1]![2]!);
        expect(leading[1]![2]).toEqual(leading[2]![2]);
        expect(leading[0]![2]).toBe(leading[0]![3]);
        const opening = cells(frame((500+.15*350)/850));
        if (direction === "bottom-right") opening.reverse();
        expect(opening[0]![2]).toBeCloseTo(1-leading[0]![2]!);
        const delta = 1000/30/duration;
        for (const t of [.5-delta,.5,.5+delta]) {
          const svg = frame(t);
          expect(svg.match(/SCENE [AB]/g)).toEqual([t < .5 ? "SCENE A" : "SCENE B"]);
          const grid = cells(svg);
          expect(grid).toHaveLength(12);
          expect(svg.split(`width="${tw+4}" height="${th+4}"`)).toHaveLength(13);
          grid.forEach(([x,y,size,opacity],i) => {
            expect(x).toBeCloseTo((i%cols+.5)*tw);
            expect(y).toBeCloseTo((Math.floor(i/cols)+.5)*th);
            expect([size,opacity]).toEqual([1,1]);
          });
        }
      }
    });
  }
}

for (const ratio of ratios) {
  it(`staggers the three pricing cards and marks only the selected plan on ${ratio}`, () => {
    const cards = (svg:string) => [...svg.matchAll(/<g opacity="([^"]+)" transform="translate\(([^ ]+) ([^)]+)\)">([\s\S]*?)(?=<g opacity="|$)/g)];
    const early = cards(plans(120/4150,ratio));
    expect(early).toHaveLength(3);
    expect(Number(early[0]![1])).toBeGreaterThan(Number(early[1]![1]));
    expect(Number(early[1]![1])).toBeGreaterThan(0);
    expect(early[2]![1]).toBe("0");
    for (const recommended of [1,2,3]) {
      const params = {...pricing.defaultParams,recommended};
      const settled = cards(plans(.5,ratio,4150,params));
      expect(settled.map(card=>card[4]!.includes(">推荐<"))).toEqual([1,2,3].map(n=>n===recommended));
      expect(settled.map(card=>card[4]!.match(/>✓</g)?.length)).toEqual([1,2,3]);
      expect(new Set(settled.map(card=>card[2])).size).toBe(ratio==="9:16" ? 1 : 3);
      expect(new Set(settled.map(card=>card[3])).size).toBe(ratio==="9:16" ? 3 : 1);
      const priceSize = (t:number) => Number(cards(plans(t,ratio,4150,params))[recommended-1]![4]!
        .match(/font-size="([^"]+)">\$/)![1]);
      expect(priceSize(825/4150)).toBeGreaterThan(priceSize(.5));
    }
    expect(plans(.5,ratio,4150,{...pricing.defaultParams,prices:[]})).toContain(">No data<");
  });

  it(`separates maximum-length plan labels, price and rows at peak emphasis on ${ratio}`, () => {
    const svg = plans(825/4150,ratio,4150,{
      ...pricing.defaultParams, tiers:["甲","乙","丙"].map(s=>s.repeat(12)),
      features:["壹","贰","叁"].map(s=>s.repeat(8)), prices:Array(3).fill("价".repeat(8)),
    });
    const cards = svg.split(/<g opacity="1" transform="translate\([^)]+\)">/).slice(1);
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      const bounds = card.match(/<rect width="([^"]+)" height="([^"]+)"/)!;
      const boxes = [...card.matchAll(/<text x="([^"]+)" y="([^"]+)"([^>]*)font-size="([^"]+)"[^>]*>([^<]+)</g)]
        .map(([,x,y,attrs,size,label]) => {
          const extent = Number(size)*Array.from(label!).length;
          const left = Number(x)-(attrs!.includes('text-anchor="start"') ? 0 : extent/2);
          return {left,right:left+extent,y:Number(y),size:Number(size)};
        });
      expect(boxes.length).toBeGreaterThanOrEqual(8);
      boxes.forEach((a,i)=>{
        expect(a.left).toBeGreaterThan(0);
        expect(a.right).toBeLessThan(Number(bounds[1]));
        expect(a.y+a.size/2).toBeLessThan(Number(bounds[2]));
        for (const b of boxes.slice(i+1)) {
          expect(a.right <= b.left || b.right <= a.left || Math.abs(a.y-b.y) > (a.size+b.size)/2).toBe(true);
        }
      });
    }
  });

  for (const direction of ["left-to-right","right-to-left"] as const) {
    it(`keeps the diagonal cut covered across ${ratio} sweeping ${direction}`, () => {
      const {width,height} = getViewport(ratio);
      for (const angle of [10,22,40]) for (const duration of [450,800,2000]) {
        const delta = 1000/30/duration;
        let previous = -Infinity;
        for (const t of [0,.25,.4,.5-delta,.5,.5+delta,.6,.75,1]) {
          const svg = sweep(t,ratio,duration,{direction,angle});
          expect(svg.match(/SCENE [AB]/g)).toEqual([t < .5 ? "SCENE A" : "SCENE B"]);
          expect(svg.includes(`translate(${width} 0) scale(-1 1)"><polygon`)).toBe(direction==="right-to-left");
          const bands = [...svg.matchAll(/<polygon points="([^"]+)" fill="([^"]+)"/g)];
          expect(bands.map(b=>b[2])).toEqual([palette.tokens.surface,palette.tokens.accent,palette.tokens.inkPrimary]);
          const [left,right,bottom,tail] = bands[0]![1]!.split(" ").map(pair=>parseFloat(pair)) as [number,number,number,number];
          expect(right).toBeGreaterThan(previous);
          previous = right;
          expect(right-bottom).toBeCloseTo((height+4)*Math.tan(angle*Math.PI/180));
          if (t === 0) expect(right).toBeLessThan(0);
          if (t === 1) expect(tail).toBeGreaterThan(width);
          if (t >= .4 && t <= .6) {
            expect(left).toBeLessThan(0);
            expect(bottom).toBeGreaterThan(width);
          }
        }
      }
    });
  }
}

it("accepts the podcast outro directly with the default 500 ms film cut", () => {
  const shot = podcast.shots[podcast.shots.length-1]!;
  expect(shot.effectId).toBe(film.spec.id);
  expect(shot.durationMs).toBe(film.spec.timing.defaultDurationMs);
  expect(film.paramsSchema.parse({...film.defaultParams,...shot.params})).toEqual(film.defaultParams);
  expect(podcast.recommendedAspectRatio).toBe(film.spec.defaultAspectRatio);
});

for (const ratio of ratios) {
  const {width,height} = getViewport(ratio);
  const scale = Math.min(width,height)/1000;
  const span = Math.max(width,height)/scale;
  const exposure = (svg:string) => Number(svg.match(/data-exposure="" opacity="([^"]+)"/)?.[1]);
  const bladeY = (svg:string) => Number(svg.match(/<rect x="-2" y="([^"]+)"/)?.[1]);

  it(`registers paired sprocket rails along the long edges of ${ratio}`, () => {
    const svg = flash(.5,ratio);
    expect(svg).toContain(ratio === "9:16" ? `matrix(0 ${scale} ${scale} 0 0 0)` : `scale(${scale})`);
    const holes = [...svg.matchAll(/<rect x="([^"]+)" y="20" width="52" height="34"/g)].map(m=>Number(m[1]));
    const count = Math.round(span/110);
    expect(holes).toHaveLength(2*count);
    expect(holes.slice(0,count)).toEqual(holes.slice(count));
    holes.slice(0,count).forEach((x,i)=>expect(x+26).toBeCloseTo((i+.5)*span/count));
    expect(svg).toContain("translate(0 1000) scale(1 -1)");
    const bloom = svg.split("data-exposure=")[1]!.split('opacity="1"><g>')[0]!;
    for (const token of [palette.tokens.accent,palette.tokens.highlight]) {
      expect(bloom).toContain(`fill="${token}"`);
    }
    expect(exposure(flash(.5,ratio,500,{intensity:.1}))).toBeCloseTo(.1);
  });

  for (const duration of [400,500,1800]) {
    it(`scales the 180/140/180 shutter and peaks once on ${ratio} at ${duration} ms`, () => {
      const frame = (ms:number) => flash(ms/500,ratio,duration);
      for (const t of [0,1]) {
        const endpoint = flash(t,ratio,duration);
        expect(endpoint.match(/SCENE [AB]/g)).toEqual([t ? "SCENE B" : "SCENE A"]);
        expect(endpoint).not.toMatch(/data-exposure|<rect x="-2"|height="34" rx="7"/);
      }
      expect(bladeY(frame(90))).toBeCloseTo(-503);
      expect(bladeY(frame(410))).toBeCloseTo(499);
      const step = 500*1000/30/duration;
      for (const ms of [180,215,250-step,250,250+step,285,320]) {
        const svg = frame(ms);
        expect(svg.match(/SCENE [AB]/g)).toEqual([ms < 250 ? "SCENE A" : "SCENE B"]);
        expect(bladeY(svg)).toBeCloseTo(-2);
        expect(svg).toContain(`width="${span+4}" height="1004" fill="${palette.tokens.bg}"`);
        expect(exposure(svg)).toBeCloseTo((1-((ms-250)/70)**2)**2);
        if (ms !== 250) expect(exposure(svg)).toBeLessThan(1);
      }
      expect(exposure(frame(250))).toBe(1);
    });
  }
}

it("formats negative changes and percentage boundaries", () => {
  const svg = count(0.5,"1:1",undefined,{...kpi.defaultParams,trend:"down",endValue:-12.5,decimals:2,suffix:"k"});
  expect(svg).toContain("$-12.50k");
  expect(svg).toContain(palette.tokens.danger);
  for (const percentage of [0,100]) {
    expect(dial(0.5,"16:9",undefined,{...ring.defaultParams,percentage})).toContain(`stroke-dashoffset="${1-percentage/100}"`);
  }
});

it("handles zero series and shorter chains", () => {
  for (const length of [2,6]) {
    const series = Array.from({length}, (_,i) => ({ label: String(i), value: 0 }));
    expect(chart(0.5,"9:16",undefined,{...bars.defaultParams,series})).not.toMatch(/NaN|Infinity/);
  }
  expect(chain(0.5,"1:1",undefined,{...flow.defaultParams,steps:["A","B","C"]})).not.toContain(">04<");
});

it("supports alternate transition geometry", () => {
  for (const direction of ["bottom-to-top","right-to-left"] as const) {
    for (const bandCount of [3,5]) {
      const svg = strips(0.3,"9:16",undefined,{...wipe.defaultParams,direction,bandCount,skewDeg:18});
      expect(svg).not.toMatch(/NaN|undefined/);
      expect(svg).not.toBe(strips(0.3,"9:16"));
    }
  }
  for (const direction of ["right","up","in"] as const) {
    expect(push(0.7,"16:9",undefined,{...zoom.defaultParams,direction,intensity:2})).not.toBe(push(0.7,"16:9"));
  }
});

it("centers flat and singleton series and reveals only the reached portion", () => {
  const points = ["A","B","C"].map(label => ({ label, value: -4 }));
  const params = { ...trend.defaultParams, points, focusIndex: 1 };
  expect(line(0.5,"1:1",undefined,params)).toContain('points="100,500 500,500 900,500"');
  expect(line(0.5,"1:1",undefined,{ ...params, points: points.slice(0,1) })).toContain('points="500,500"');
  expect(line(0.01,"1:1",undefined,params)).not.toContain("900,500");
  const empty = line(0.5,"1:1",undefined,{ ...params, points: [] });
  expect(empty).toContain(">No data<");
  expect(empty).not.toMatch(/polyline|<text[^>]*>[^<]*\d/);
});

it("rejects invalid weights and renders no synthetic percentages", () => {
  for (const values of [[],[0,0],[-1,3],[NaN,2],[Infinity,1]]) {
    const params = { values, labels: values.map(String), focusIndex: 0 };
    expect(sector.paramsSchema.safeParse(params).success).toBe(false);
    const svg = pie(0.5,"9:16",undefined,params);
    expect(svg).toContain(">No data<");
    expect(svg).not.toMatch(/\d%<|NaN|Infinity/);
  }
  const single = pie(0.5,"16:9",undefined,{ values:[1], labels:["Only"], focusIndex:0 });
  expect(single).toContain(">100%<");
  expect(single).toMatch(/<path d="M[^"]+A[^"]+A[^"]+Z"/);
  const split = pie(0.5,"1:1",undefined,{values:["1","3"],labels:["A","B"],focusIndex:1});
  expect(split).toContain(">75%<");
});

for (const ratio of ratios) {
  const { width, height } = getViewport(ratio);
  for (const direction of ["left-to-right","right-to-left"] as const) {
    it(`matches position and swaps exactly one scene on ${ratio} ${direction}`, () => {
      const sign = direction === "left-to-right" ? 1 : -1;
      for (const duration of [400,700,1400]) {
        const delta = 1000/30/duration;
        for (const [t,x] of [[0,0.2],[1.5/7,0.2625],[3/7,0.45],[0.5-delta,0.5-0.7*delta],
          [0.5,0.5],[0.5+delta,0.5+0.7*delta],[4/7,0.55],[5.5/7,0.7375],[1,0.8]] as const) {
          // At 400 ms the adjacent frames lie outside the central linear interval.
          const svg = match(t,ratio,duration,{direction,anchorY:0.4});
          expect(svg.match(/SCENE [AB]/g)).toEqual([t < 0.5 ? "SCENE A" : "SCENE B"]);
          const position = svg.match(/data-subject="" transform="translate\(([^ ]+) ([^)]+)\)/);
          const expected = duration === 400 && Math.abs(Math.abs(t-0.5)-delta) < 1e-8
            ? t < 0.5 ? 0.2+0.25*(7*t/3)**2 : 0.8-0.25*(7*(1-t)/3)**2
            : x;
          expect(Number(position?.[1])).toBeCloseTo(width*(0.5+sign*(expected-0.5)));
          expect(Number(position?.[2])).toBeCloseTo(height*0.4);
        }
      }
    });

    it(`covers every corner during the splice on ${ratio} ${direction}`, () => {
      for (const duration of [400,700,1600]) {
        for (const edgeTilt of [-25,0,25]) {
          for (const t of [3/7,0.5-1e-6,0.5,4/7]) {
            const svg = pass(t,ratio,duration,{direction,edgeTilt});
            expect(svg.match(/SCENE [AB]/g)).toEqual([t < 0.5 ? "SCENE A" : "SCENE B"]);
            const vertices = svg.match(/<polygon points="([^"]+)"/)![1]!.split(" ")
              .map(pair => pair.split(",").map(Number));
            vertices.forEach((p,i) => {
              expect(i === 0 || i === 3 ? p[0]! < 0 : p[0]! > width).toBe(true);
              expect(i < 2 ? p[1]! < 0 : p[1]! > height).toBe(true);
            });
          }
        }
      }
    });
  }
}
