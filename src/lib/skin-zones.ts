/** Client-only skin zone scoring from canvas pixel regions (no photo upload). */

export type ZoneKey = "forehead" | "nose" | "leftCheek" | "rightCheek" | "chin";

type Box = { x: number; y: number; width: number; height: number };

function regionBox(
  detection: { box: Box },
  zone: ZoneKey
): Box {
  const { x, y, width, height } = detection.box;
  switch (zone) {
    case "forehead":
      return { x: x + width * 0.2, y: y, width: width * 0.6, height: height * 0.22 };
    case "nose":
      return {
        x: x + width * 0.35,
        y: y + height * 0.35,
        width: width * 0.3,
        height: height * 0.28,
      };
    case "leftCheek":
      return {
        x: x + width * 0.08,
        y: y + height * 0.4,
        width: width * 0.28,
        height: height * 0.28,
      };
    case "rightCheek":
      return {
        x: x + width * 0.64,
        y: y + height * 0.4,
        width: width * 0.28,
        height: height * 0.28,
      };
    case "chin":
      return {
        x: x + width * 0.3,
        y: y + height * 0.72,
        width: width * 0.4,
        height: height * 0.22,
      };
  }
}

export function extractRegion(
  canvas: HTMLCanvasElement,
  detection: { box: Box },
  zone: ZoneKey
): ImageData | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const box = regionBox(detection, zone);
  const x = Math.max(0, Math.floor(box.x));
  const y = Math.max(0, Math.floor(box.y));
  const w = Math.max(1, Math.floor(box.width));
  const h = Math.max(1, Math.floor(box.height));
  try {
    return ctx.getImageData(x, y, Math.min(w, canvas.width - x), Math.min(h, canvas.height - y));
  } catch {
    return null;
  }
}

function avgChannels(data: ImageData) {
  let r = 0,
    g = 0,
    b = 0,
    bright = 0;
  const px = data.data;
  const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    r += px[i];
    g += px[i + 1];
    b += px[i + 2];
    bright += (px[i] + px[i + 1] + px[i + 2]) / 3;
  }
  return { r: r / n, g: g / n, b: b / n, bright: bright / n };
}

export function detectShine(zones: Record<ZoneKey, ImageData | null>): number {
  const vals = Object.values(zones)
    .filter(Boolean)
    .map((z) => avgChannels(z!).bright);
  if (!vals.length) return 50;
  const max = Math.max(...vals);
  return Math.min(100, Math.round((max / 255) * 100));
}

export function detectRedness(zones: Record<ZoneKey, ImageData | null>): number {
  const scores = Object.values(zones)
    .filter(Boolean)
    .map((z) => {
      const { r, g, b } = avgChannels(z!);
      return Math.max(0, r - (g + b) / 2);
    });
  if (!scores.length) return 40;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.min(100, Math.round((avg / 80) * 100));
}

export function detectTexture(zones: Record<ZoneKey, ImageData | null>): number {
  let total = 0;
  let count = 0;
  for (const z of Object.values(zones)) {
    if (!z) continue;
    const px = z.data;
    let diff = 0;
    for (let i = 4; i < px.length; i += 4) {
      diff += Math.abs(px[i] - px[i - 4]);
    }
    total += diff / (px.length / 4);
    count++;
  }
  if (!count) return 50;
  return Math.min(100, Math.round((total / count / 40) * 100));
}

export function detectHydration(zones: Record<ZoneKey, ImageData | null>): number {
  // Lower high-frequency noise + mid brightness ≈ better hydration proxy
  const texture = detectTexture(zones);
  const shine = detectShine(zones);
  return Math.min(100, Math.max(0, Math.round(100 - texture * 0.45 + (shine > 70 ? -10 : 10))));
}

export function analyzeSkinZones(
  canvas: HTMLCanvasElement,
  detection: { box: Box }
) {
  const zones = {
    forehead: extractRegion(canvas, detection, "forehead"),
    nose: extractRegion(canvas, detection, "nose"),
    leftCheek: extractRegion(canvas, detection, "leftCheek"),
    rightCheek: extractRegion(canvas, detection, "rightCheek"),
    chin: extractRegion(canvas, detection, "chin"),
  };
  return {
    oiliness: detectShine(zones),
    redness: detectRedness(zones),
    texture: detectTexture(zones),
    hydration: detectHydration(zones),
  };
}
