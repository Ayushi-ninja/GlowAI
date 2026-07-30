/**
 * Free-tier HuggingFace Inference API — Stable Diffusion XL.
 * Falls back to a generated SVG placeholder when the key is missing or the API fails.
 */

function placeholderSvg(label: string): Buffer {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="0 0 768 768">
  <defs>
    <radialGradient id="g" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#f2ddd9"/>
      <stop offset="55%" stop-color="#e8c4bc"/>
      <stop offset="100%" stop-color="#c9847a"/>
    </radialGradient>
  </defs>
  <rect width="768" height="768" fill="url(#g)"/>
  <circle cx="220" cy="260" r="90" fill="#faf7f2" opacity="0.25"/>
  <circle cx="520" cy="420" r="140" fill="#7a9e87" opacity="0.18"/>
  <text x="384" y="390" text-anchor="middle" font-family="Georgia, serif" font-size="36" fill="#2c2420">Skin texture</text>
  <text x="384" y="440" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#8c8078">${label}</text>
  <text x="384" y="720" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#2c2420" opacity="0.5">GlowAI · Sera Dreams</text>
</svg>`;
  return Buffer.from(svg, "utf8");
}

export async function generateSkinTextureImage(
  seraDescription: string,
  label: string
): Promise<{ buffer: Buffer; contentType: string; source: "huggingface" | "placeholder" }> {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  const prompt = `close-up skin texture, ${seraDescription}, skincare photography, macro lens, no face, clinical aesthetic`;

  if (!apiKey || apiKey.includes("get_free_at")) {
    return {
      buffer: placeholderSvg(label),
      contentType: "image/svg+xml",
      source: "placeholder",
    };
  }

  try {
    const res = await fetch(
      "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-base-1.0",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inputs: prompt }),
        signal: AbortSignal.timeout(120_000),
      }
    );

    if (!res.ok) {
      console.warn("[HF] SDXL failed:", res.status, await res.text());
      return {
        buffer: placeholderSvg(label),
        contentType: "image/svg+xml",
        source: "placeholder",
      };
    }

    const contentType = res.headers.get("content-type") || "image/png";
    if (contentType.includes("application/json")) {
      console.warn("[HF] JSON response (model loading?):", await res.text());
      return {
        buffer: placeholderSvg(label),
        contentType: "image/svg+xml",
        source: "placeholder",
      };
    }

    const ab = await res.arrayBuffer();
    return {
      buffer: Buffer.from(ab),
      contentType: contentType.includes("image") ? contentType : "image/png",
      source: "huggingface",
    };
  } catch (err) {
    console.warn("[HF] generateSkinTextureImage error:", err);
    return {
      buffer: placeholderSvg(label),
      contentType: "image/svg+xml",
      source: "placeholder",
    };
  }
}
