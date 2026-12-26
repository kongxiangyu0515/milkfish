import { useI18n } from "../lib/i18n";
import type { ParamFieldMeta } from "@milkfish/schema";
type Point = { label: string; value: number };
export default function Parameters({
  field: f,
  value,
  set,
}: {
  field: ParamFieldMeta;
  value: unknown;
  set: (next: unknown) => void;
}) {
  const { tr, local } = useI18n();
  const fieldLabel = local(f.labelZh, f.label);
  function input() {
    switch (f.type) {
      case "boolean":
        return (
          <input
            aria-label={fieldLabel}
            type="checkbox"
            role="switch"
            checked={Boolean(value)}
            onChange={(e) => set(e.target.checked)}
          />
        );
      case "number":
        return (
          <div className="row">
            <input
              aria-label={fieldLabel}
              type="range"
              min={f.min ?? Math.min(0, Number(value))}
              max={f.max ?? Math.max(100, Number(value))}
              step={f.step ?? 1}
              value={Number(value)}
              onChange={(e) => set(+e.target.value)}
            />
            <input
              type="number"
              aria-label={fieldLabel}
              value={Number(value)}
              min={f.min}
              max={f.max}
              step={f.step}
              onChange={(e) => set(+e.target.value)}
            />
          </div>
        );
      case "enum":
        return (
          <div className="segments">
            {f.options?.map((o) => (
              <button
                key={o.value}
                aria-pressed={o.value === value}
                onClick={() => set(o.value)}
              >
                {local(o.labelZh ?? o.label, o.label)}
              </button>
            ))}
          </div>
        );
      case "string-list":
        return (
          <textarea
            aria-label={fieldLabel}
            rows={4}
            value={(value as string[]).join("\n")}
            onChange={(e) => set(e.target.value.split("\n"))}
          />
        );
      case "data-series": {
        const points = value as Point[];
        return (
          <>
            {points.map((p, i) => {
              const update = (change: Partial<Point>) =>
                set(points.map((q, j) => (i === j ? { ...q, ...change } : q)));
              return (
                <div key={i} className="row">
                  <input
                    aria-label={local("标签 " + (i + 1), "Label " + (i + 1))}
                    value={p.label}
                    onChange={(e) => update({ label: e.target.value })}
                  />
                  <input
                    type="number"
                    aria-label={local("数值 " + (i + 1), "Value " + (i + 1))}
                    value={p.value}
                    onChange={(e) => update({ value: +e.target.value })}
                  />
                  <button onClick={() => set(points.filter((_, j) => j !== i))}>
                    −
                  </button>
                </div>
              );
            })}
            <button
              onClick={() =>
                set([
                  ...points,
                  { label: local("项目 " + (points.length + 1), "Item " + (points.length + 1)), value: 1 },
                ])
              }
            >
              {tr("+ 添加数据")}
            </button>
          </>
        );
      }
      default:
        return (
          <input
            aria-label={fieldLabel}
            value={String(value)}
            onChange={(e) => set(e.target.value)}
          />
        );
    }
  }
  return (
    <div className="field" title={f.description}>
      <strong>{fieldLabel}</strong>
      {input()}
    </div>
  );
}
