import { getSafeZone } from "@milkfish/visual-kit/themes";
import { FINANCE_FOOTER } from "./presets";
import { BrandKitSchema, ColorSchema, type BrandKit } from "./schema";

function channels(hex: string) {
  const value = Number.parseInt(ColorSchema.parse(hex).slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255] as const;
}

function linear(channel: number) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(a: string, b: string): number {
  const x = relativeLuminance(a);
  const y = relativeLuminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Move toward the higher-contrast endpoint, keeping as much of the original tint as possible.
function readableColor(color: string, background: string, minimum: number) {
  const rgb = channels(color);
  const end = contrastRatio("#FFFFFF", background) > contrastRatio("#000000", background) ? 255 : 0;
  const mix = (step: number) => "#" + rgb.map(c =>
    Math.round(c + (end - c) * step / 255).toString(16).padStart(2, "0")
  ).join("").toUpperCase();
  let low = 0;
  let high = 255;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (contrastRatio(mix(mid), background) >= minimum) high = mid;
    else low = mid;
  }
  return mix(high);
}

export interface BrandKitIssue {
  code: "contrast" | "caption-size" | "finance-footer" | "safe-zone" | "overlap";
  path: string;
  message: string;
  ratio?: number;
  minimum?: number;
}

type Box = BrandKit["watermark"]["box"];

function intersects(a: Box, b: Box) {
  return a.x < b.x + b.width && b.x < a.x + a.width &&
    a.y < b.y + b.height && b.y < a.y + a.height;
}

function inspect(input: BrandKit, repair: boolean) {
  const kit = BrandKitSchema.parse(input);
  const issues: BrandKitIssue[] = [];
  const fixes: string[] = [];
  const { palette, captionStyle: caption, complianceFooter: footer, typography: { title } } = kit;

  function checkColor(path: string, label: string, fg: string, bg: string, minimum = 4.5) {
    const ratio = contrastRatio(fg, bg);
    if (ratio >= minimum) return fg;
    issues.push({ code: "contrast", path, ratio, minimum,
      message: `${label}与底色的对比度低于 ${minimum}:1。` });
    if (!repair) return fg;
    const color = readableColor(fg, bg, minimum);
    fixes.push(`把${label}从 ${fg} 调为 ${color}，对比度已达到 ${minimum}:1。`);
    return color;
  }

  const large = title.fontSizePx >= 24 || (title.fontWeight >= 700 && title.fontSizePx >= 19);
  palette.inkPrimary = checkColor("palette.inkPrimary", "正文颜色", palette.inkPrimary, palette.bg);
  palette.inkSecondary = checkColor("palette.inkSecondary", "角标和声明文字颜色", palette.inkSecondary, palette.bg);
  palette.accent = checkColor("palette.accent", "正文强调色", palette.accent, palette.bg);
  palette.accentAlt = checkColor("palette.accentAlt", "标题颜色", palette.accentAlt, palette.bg, large ? 3 : 4.5);
  caption.color = checkColor("captionStyle.color", "字幕颜色", caption.color, caption.background);

  if (caption.fontSizePx < 26) {
    issues.push({ code: "caption-size", path: "captionStyle.fontSizePx", message: "手机字幕字号小于 26px。" });
    if (repair) {
      fixes.push(`将字幕从 ${caption.fontSizePx}px 放大到 26px，方便手机阅读。`);
      caption.fontSizePx = 26;
    }
  }
  if (kit.domain === "finance-insurance" && (!footer.enabled || !footer.text)) {
    issues.push({ code: "finance-footer", path: "complianceFooter", message: "金融保险内容缺少可见的合规声明。" });
    if (repair) {
      footer.enabled = true;
      fixes.push(footer.text ? "已重新打开原有的金融声明底栏。" : "已补上金融声明模板，请在发布前核对文案。");
      footer.text ||= FINANCE_FOOTER;
    }
  }

  const safe = getSafeZone(kit.safeZonePreset).safeRect;
  const layers = [
    { path: "watermark.box", label: "水印", ...kit.watermark },
    { path: "captionStyle.box", label: "字幕", enabled: true, box: caption.box },
    { path: "complianceFooter.box", label: "声明底栏", ...footer },
  ].filter(layer => layer.enabled);
  for (const { path, label, box } of layers) {
    const sides = [
      box.x < safe.x && "左侧", box.y < safe.y && "顶部",
      box.x + box.width > safe.right && "右侧", box.y + box.height > safe.bottom && "底部",
    ].filter(Boolean);
    if (!sides.length) continue;
    issues.push({ code: "safe-zone", path, message: `${label}超出${sides.join("、")}安全线。` });
    if (repair) {
      box.width = Math.min(box.width, safe.width);
      box.height = Math.min(box.height, safe.height);
      box.x = Math.max(safe.x, Math.min(box.x, safe.right - box.width));
      box.y = Math.max(safe.y, Math.min(box.y, safe.bottom - box.height));
      fixes.push(`已将${label}移入 ${kit.safeZonePreset} 安全区，避开${sides.join("、")}界面。`);
    }
  }

  // Clamping two bottom-aligned boxes can cause a new collision.
  if (layers.some((a, i) => layers.slice(i + 1).some(b => intersects(a.box, b.box)))) {
    issues.push({ code: "overlap", path: "safeZonePreset", message: "水印、字幕或声明底栏互相遮挡。" });
    if (repair) {
      const maxHeight = Math.floor((safe.height - 24) / layers.length);
      let bottom = safe.bottom;
      for (const { path, box } of layers.reverse()) {
        box.height = Math.min(box.height, maxHeight);
        box.y = path === "watermark.box" ? safe.y : bottom - box.height;
        bottom = box.y - 12;
      }
      fixes.push("已把重叠的元素上下错开，为字幕和底栏留出间距。");
    }
  }
  return { kit, issues, fixes };
}

export function auditBrandKit(kit: BrandKit): BrandKitIssue[] {
  return inspect(kit, false).issues;
}

export function autoFixBrandKit(input: BrandKit): { kit: BrandKit; fixes: string[] } {
  const { kit, fixes } = inspect(input, true);
  return { kit, fixes };
}
