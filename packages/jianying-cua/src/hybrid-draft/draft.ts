import { randomUUID } from "node:crypto";
import { basename, dirname } from "node:path";
import { type HybridStoryboardInput, type prepare, us } from "./input.js";

export type Media = { path: string; duration: number; width: number; height: number; has_audio: boolean };
const id = () => randomUUID().toUpperCase();
const platform = { app_id: 3704, app_source: "lv", app_version: "5.9.0", os: "windows" };
function segment(
  material_id: string,
  start: number,
  end: number,
  render_index: number,
  offset: number | null,
  y = 0,
) {
  const duration = end - start;
  return {
    id: id(),
    material_id,
    render_index,
    track_render_index: 0,
    ...(offset === null ? {} : { hdr_settings: { mode: 1, intensity: 1, nits: 1000 } }),
    target_timerange: { start, duration },
    source_timerange: offset === null ? null : { start: offset, duration },
    clip: {
      alpha: 1,
      flip: { horizontal: false, vertical: false },
      rotation: 0,
      scale: { x: 1, y: 1 },
      transform: { x: 0, y },
    },
    uniform_scale: { on: true, value: 1 },
    speed: 1,
    volume: render_index === 0 ? 1 : 0,
    visible: true,
    reverse: false,
    is_tone_modify: false,
    common_keyframes: [],
    keyframe_refs: [],
    extra_material_refs: [] as string[],
  };
}
type Segment = ReturnType<typeof segment>;
function attach<T extends { type: string }>(segments: Segment[], make: (s: Segment) => T) {
  return segments.map((s) => {
    const material = { id: id(), ...make(s) };
    s.extra_material_refs.push(material.id);
    return material;
  });
}
function track(type: "video" | "text", name: string, render_index: number) {
  return {
    id: id(),
    type,
    name,
    render_index,
    attribute: 0,
    flag: 0,
    is_default_name: false,
    segments: [] as Segment[],
  };
}
function video(media: Media) {
  return {
    ...media,
    id: id(),
    type: "video",
    material_name: basename(media.path),
    local_material_id: "",
    category_name: "local",
    check_flag: 63487,
    crop: {
      upper_left_x: 0,
      upper_left_y: 0,
      upper_right_x: 1,
      upper_right_y: 0,
      lower_left_x: 0,
      lower_left_y: 1,
      lower_right_x: 1,
      lower_right_y: 1,
    },
    crop_ratio: "free",
    crop_scale: 1,
  };
}
export function assemble(
  board: HybridStoryboardInput,
  plan: ReturnType<typeof prepare>,
  source: Media | undefined,
  overlays: Map<string, Media>,
  dryRun: boolean,
) {
  const { shots, captions } = plan;
  const main = track("video", "口播", 0),
    ae = track("video", "透明模板", 1);
  const subs = track("text", "字幕", 14000),
    titles = track("text", "标题", 14001);
  const videos = [],
    texts = [],
    transitions = [],
    records = [];
  const transitionRefs = new Map<Segment, string>();
  const base = source && video(source);
  if (base) videos.push(base);
  function label(text: string, start: number, end: number, title: boolean) {
    const target = title ? titles : subs;
    const size = title ? 12 : 8;
    const color = title ? [255, 209, 61] : [255, 255, 255];
    const mat = {
      id: id(),
      type: title ? "text" : "subtitle",
      alignment: 1,
      typesetting: 0,
      check_flag: 7,
      global_alpha: 1,
      text_alpha: 1,
      text_color: "#" + color.map((n) => n.toString(16).padStart(2, "0")).join(""),
      font_size: size,
      line_feed: 1,
      line_max_width: 0.85,
      line_spacing: 0.02,
      letter_spacing: 0,
      content: JSON.stringify({
        text,
        styles: [
          {
            range: [0, Array.from(text).length],
            bold: title,
            size,
            italic: false,
            underline: false,
            strokes: [],
            fill: {
              alpha: 1,
              content: {
                render_type: "solid",
                solid: { alpha: 1, color: color.map((n) => n / 255) },
              },
            },
          },
        ],
      }),
    };
    target.segments.push(segment(mat.id, start, end, target.render_index, null, title ? 0.55 : -0.72));
    return mat;
  }
  for (const c of captions) texts.push(label(c.text, c.start, c.end, false));
  for (const [i, s] of shots.entries()) {
    const { start, end, shotId, externalAep } = s;
    if (base) {
      const clip = segment(base.id, start, end, main.render_index, us(s.sourceStartMs ?? s.startMs));
      const next = shots[i + 1];
      if (s.transition === "dissolve" && next?.start === end) {
        const transition = {
          id: id(),
          type: "transition",
          name: "叠化",
          platform: "all",
          is_overlap: true,
          effect_id: "322577",
          resource_id: "6724845717472416269",
          category_id: "",
          category_name: "",
          duration: Math.floor(Math.min(500000, (end - start) / 2, (next.end - end) / 2)),
        };
        if (transition.duration) {
          transitions.push(transition);
          transitionRefs.set(clip, transition.id);
        }
      }
      main.segments.push(clip);
    }
    if (s.title) texts.push(label(s.title, start, end, true));
    const media = overlays.get(shotId);
    const overlay = media && video(media);
    if (overlay) {
      videos.push(overlay);
      ae.segments.push(segment(overlay.id, start, end, ae.render_index, 0));
    }
    records.push({
      shotId,
      effectId: s.effectId,
      startUs: start,
      durationUs: end - start,
      trackMode: overlay ? "ae_template" : "jianying",
      sourceStartUs: base && us(s.sourceStartMs ?? s.startMs),
      externalAep,
      overlayId: overlay?.id,
      overlayPath: overlay?.path,
      placeholder: !!overlay && dryRun,
    });
  }
  const tracks = [main, ae, subs, titles].filter((t) => t.segments.length);
  // Jianying indexes the serialized track list, including text and excluding empty tracks.
  tracks.forEach((t, index) => {
    for (const s of t.segments) s.track_render_index = index;
  });
  // Auxiliary materials belong to individual clips, even when they share a source file.
  const clips = [...main.segments, ...ae.segments];
  const labels = [...subs.segments, ...titles.segments];
  // Native clips reference an outgoing transition between the placeholder and canvas.
  const speeds = attach(clips, (s) => ({ type: "speed", mode: 0, speed: s.speed }));
  const placeholder_infos = attach(clips, () => ({ type: "placeholder_info", meta_type: "none" }));
  for (const [clip, ref] of transitionRefs) clip.extra_material_refs.push(ref);
  const summary = [main, subs, ae, titles].map((t) => ({
    count: t.segments.length,
    durationUs: t.segments.reduce((sum, s) => sum + s.target_timerange.duration, 0),
  }));
  const duration = shots.at(-1)!.end;
  const [width, height] =
    board.aspectRatio === "16:9" ? [1920, 1080] : board.aspectRatio === "1:1" ? [1080, 1080] : [1080, 1920];
  const content = {
    id: id(),
    duration,
    fps: board.fps,
    canvas_config: { width, height, ratio: "original" },
    version: 360000,
    new_version: "110.0.0",
    platform,
    last_modified_platform: platform,
    config: { maintrack_adsorb: false },
    color_space: 0,
    path: "",
    uneven_animation_template_info: {},
    render_index_track_mode_on: true,
    keyframes: { audios: [], videos: [], texts: [], filters: [], stickers: [], adjusts: [], handwrites: [] },
    materials: {
      videos,
      texts,
      transitions,
      audios: [],
      speeds,
      placeholder_infos,
      effects: [],
      video_effects: [],
      audio_effects: [],
      material_animations: attach(labels, () => ({ type: "sticker_animation", animations: [] })),
      canvases: attach(clips, () => ({ type: "canvas_color", color: "", blur: 0 })),
      stickers: [],
      masks: [],
      beats: [],
      audio_fades: [],
      sound_channel_mappings: attach(clips, () => ({
        type: "none",
        audio_channel_mapping: 0,
        is_config_open: false,
      })),
      vocal_separations: attach(clips, () => ({ type: "vocal_separation", choice: 0, removed_sounds: [] })),
    },
    tracks,
  };
  const manifest = {
    draftId: content.id,
    title: board.title,
    paletteId: board.paletteId,
    dryRun,
    durationUs: duration,
    sourceVideoPath: source?.path,
    shots: records,
    subtitles: captions,
    summary: { main: summary[0]!, subtitles: summary[1]!, ae: summary[2]!, titles: summary[3]! },
  };
  return { content, manifest };
}

export function meta(content: ReturnType<typeof assemble>["content"], dir: string) {
  const now = Date.now() * 1000;
  return {
    draft_id: content.id,
    draft_name: basename(dir),
    draft_fold_path: dir,
    draft_root_path: dirname(dir),
    draft_cover: "",
    draft_is_invisible: false,
    tm_draft_create: now,
    tm_draft_modified: now,
    tm_duration: content.duration,
    draft_materials: [0, 1, 2, 3, 6, 7, 8].map((type) => ({
      type,
      value: type
        ? []
        : content.materials.videos.map((v) => ({
            id: v.id,
            file_Path: v.path,
            extra_info: v.material_name,
            metetype: "video",
            duration: v.duration,
            width: v.width,
            height: v.height,
          })),
    })),
  };
}
