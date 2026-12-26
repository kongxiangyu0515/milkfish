// Keep the matched lexeme verbatim. Never coerce a financial callout to Number.
const amount = String.raw`[+\-−＋－负]?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const measure = String.raw`(?:[%％‰]|[万亿]?(?:美元|美金|港币|港元|人民币|元)|[万亿]|倍|个?百分点|[bB][pP]|年(?:回本)?)`;
const unit = "(?:\\s*" + measure + ")";
const metric = new RegExp("第?" + amount + "(?:" + unit + "?\\s*(?:至|到|~|～|—|–|-)\\s*第?" + amount + ")?" + unit, "g");

export function metricFact(text: string, choice?: string) {
  const all = [...text.matchAll(metric)].map(m => {
    const raw = m[0].trim(), at = m.index! + m[0].length;
    const units = raw.match(new RegExp(measure, "g"))!;
    if (units.length > 1 && units[0] !== units[1]) {
      if (units[0] === "年" && /年\s*-/.test(raw)) return { raw: raw.slice(raw.indexOf("年") + 1).trim(), at };
      throw Error("请明确标注区间两端的相同单位");
    }
    return { raw, at };
  });
  const values = all.filter(m => !m.raw.endsWith("年"));
  const candidates = (values.length ? values : all).filter(m => !choice || m.raw === choice);
  if (candidates.length !== 1) throw Error("请明确标注原文中的单项完整数字、符号、范围及单位");
  const { raw, at } = candidates[0]!;
  // Preserve contextual qualifiers on both sides, including 预期/非保证/回本.
  const before = text.slice(0, at - raw.length);
  const after = text.slice(at);
  // Do not promote a suffix or prefix of an unsupported number/range to a fact.
  if (/(?:[\d.＋+−－负-]|\d\s*(?:至|到|~|～|—|–))\s*$/.test(before) ||
      /^\s*(?:至|到|~|～|—|–|-)\s*[第+\-−＋－负.\d]/.test(after))
    throw Error("请明确标注完整数字及范围");
  const context = ((values.length > 1 ? before.split(/或|，|；/).at(-1)! : before) +
    (values.length > 1 ? after.split(/或|，|；/)[0]! : after)).trim()
    .replace(/^[，,。；;\s]+|[，,。；;？！!?、\s]+$/g, "").replace(/(?:为|是|或|和)(?=$|[，,；;])/, "");
  if (context.length > 28 || /[\r\n]/.test(context)) throw Error("请拆分长文稿，保留完整限定语");
  return { raw, context: context || "关键数字" };
}

export function comparison(cue: string, overrides: Record<string, unknown>) {
  // A comma inside a grouped quantity belongs to the value.
  const parts = cue.replace(/[。；;，,]\s*$/, "").split(/[、，；;|]|,(?!\d{3}(?!\d))/).map(s => s.trim());
  const row = new RegExp("^(.+?)[：:= ]+\\s*(" + amount + ")\\s*(" + measure + ")?$");
  const rows = parts.map(part => row.exec(part));
  const parsed = rows.length >= 2 && rows.every(r => r !== null);
  if (!parsed && (!Object.hasOwn(overrides, "series") || typeof overrides.unit !== "string"))
    throw Error("请提供 名称:数值单位，名称:数值单位 或显式指定 series 和 unit");
  const unit = parsed ? rows[0]![3] ?? "" : overrides.unit;
  if (parsed && (rows.some(r => (r![3] ?? "") !== unit) || ("unit" in overrides && overrides.unit !== unit)))
    throw Error("对比数据单位不一致");
  const series = parsed ? rows.map(r => ({ label: r![1]!.trim(), value: Number(r![2]!.replace(/[,\s]/g, "").replace(/[−－负]/, "-").replace("＋", "+")) })) : overrides.series;
  if (parsed && Array.isArray(overrides.series) && Array.isArray(series)) {
    const supplied = overrides.series;
    if (series.length !== supplied.length || series.some((r, i) =>
      r.value !== supplied[i]?.value || r.label !== supplied[i]?.label)) throw Error("series 与原文不符");
  }
  return { title: "数据对比", unit, series };
}
