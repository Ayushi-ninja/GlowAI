/**
 * Deterministic 384-dim skin profile embedding (no paid embedding API).
 * Encodes skin_type, concerns, tone, age, climate, budget into a normalized vector.
 */

const SKIN_TYPES = ["oily", "dry", "combination", "normal", "sensitive"];
const TONES = ["fair", "light", "medium", "tan", "deep", "deep-dark"];
const CLIMATES = ["humid", "dry", "temperate", "cold", "hot", "monsoon", "tropical"];
const BUDGETS = ["budget", "mid", "premium", "luxury"];
const CONCERNS = [
  "acne",
  "pigmentation",
  "aging",
  "dryness",
  "oiliness",
  "sensitivity",
  "pores",
  "dullness",
  "redness",
  "dark_circles",
  "texture",
  "barrier",
];

function oneHot(list: string[], value: string, offset: number, out: number[]) {
  const idx = list.findIndex((v) => value.toLowerCase().includes(v));
  if (idx >= 0) out[offset + idx] = 1;
}

function hashFill(seed: string, out: number[], start: number, len: number) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let i = 0; i < len; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    out[start + i] = ((h >>> 0) % 1000) / 1000;
  }
}

export function buildSkinEmbedding(profile: {
  skin_type?: string;
  concerns?: string[];
  skin_tone?: string;
  age?: number;
  climate?: string;
  budget?: string;
}): number[] {
  const dim = 384;
  const out = new Array(dim).fill(0);

  let o = 0;
  oneHot(SKIN_TYPES, profile.skin_type || "", o, out);
  o += SKIN_TYPES.length;
  oneHot(TONES, profile.skin_tone || "", o, out);
  o += TONES.length;
  oneHot(CLIMATES, profile.climate || "", o, out);
  o += CLIMATES.length;
  oneHot(BUDGETS, profile.budget || "", o, out);
  o += BUDGETS.length;

  const concerns = (profile.concerns || []).map((c) => c.toLowerCase());
  for (let i = 0; i < CONCERNS.length; i++) {
    if (concerns.some((c) => c.includes(CONCERNS[i]))) out[o + i] = 1;
  }
  o += CONCERNS.length;

  const age = Math.min(80, Math.max(12, Number(profile.age) || 25));
  out[o++] = age / 80;

  hashFill(
    JSON.stringify({
      t: profile.skin_type,
      c: concerns.sort().join(","),
      tone: profile.skin_tone,
      cl: profile.climate,
      b: profile.budget,
      a: age,
    }),
    out,
    o,
    dim - o
  );

  // L2 normalize for cosine distance
  let norm = 0;
  for (let i = 0; i < dim; i++) norm += out[i] * out[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < dim; i++) out[i] = out[i] / norm;

  return out;
}

export function embeddingToPgVector(values: number[]): string {
  return `[${values.map((v) => Number(v.toFixed(6))).join(",")}]`;
}
