// Conservative em estimates keep layout independent of browser font measurement.
export function em(text: string) {
  return Array.from(text).reduce((width, c) => width + (
    /[ilI.,' !|]/.test(c) ? 0.34 : /[MWmw]|[^\x00-\x7F]/.test(c) ? 1.05 : /[A-Z]/.test(c) ? 0.8 : 0.64
  ), 0);
}

export function fit(text: string, width: number, size: number) {
  return Math.min(size, width / Math.max(1, em(text)));
}

// Prefer word boundaries but allow unspaced CJK and long tokens to break.
export function wrap(text: string, limit: number) {
  return text.split(/\r?\n/).flatMap(paragraph => {
    const lines: string[] = [];
    let line = "";
    for (const char of paragraph) {
      if (line && em(line + char) > limit) {
        const space = line.lastIndexOf(" ");
        const cut = space > 0 && char !== " " ? space : line.length;
        lines.push(line.slice(0, cut));
        line = line.slice(cut).trimStart();
      }
      line = (line + char).trimStart();
    }
    return [...lines, line];
  });
}
