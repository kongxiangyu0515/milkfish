import { formatTimecode } from "@milkfish/schema";

export function collectContactSheetSvgs(
  container: Pick<HTMLElement, "querySelectorAll">,
): SVGSVGElement[] {
  const hosts = Array.from(
    container.querySelectorAll("[data-contact-frame-host]"),
  );
  if (hosts.length !== 4) throw Error("Expected four frames");
  return hosts.map((host) => {
    // Nested SVGs clip text inside a preview and belong to its outer root.
    const roots = host.querySelectorAll<SVGSVGElement>(":scope > svg");
    if (roots.length !== 1) throw Error("Expected one SVG root per frame");
    return roots[0]!;
  });
}

export async function downloadSheet(
  container: HTMLElement,
  name: string,
  palette: string,
  times: number[],
) {
  const frames = collectContactSheetSvgs(container).map(
    (frame) => frame.cloneNode(true) as SVGSVGElement,
  );
  const { width, height } = frames[0]!.viewBox.baseVal;
  const canvas = document.createElement("canvas");
  canvas.width = 4 * (width + 24) + 24;
  canvas.height = height + 180;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#f6f7fa";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#172126";
  c.font = "bold 36px sans-serif";
  c.fillText("Milkfish   /   " + name + "   ·   " + palette, 24, 60);
  c.font = "30px monospace";
  for (const [i, svg] of frames.entries()) {
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: "image/svg+xml;charset=utf-8",
      }),
    );
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const x = 24 + i * (width + 24);
      c.drawImage(img, x, 92, width, height);
      c.fillText(
        formatTimecode(times[i]!) + "  /  " + times[i] + " ms",
        x,
        height + 148,
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error("PNG encoding failed");
  const link = document.createElement("a");
  link.download = name + "-keyframes.png";
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
