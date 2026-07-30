export interface BarcodeProduct {
  id: string;
  name: string;
  brand: string;
  barcode: string;
  category: string;
  price_inr: number;
  buy_url: string;
  platform: string;
  ingredients: string[];
  skin_types: string[];
  concerns: string[];
  description?: string;
  image_url?: string;
  source: "openbeautyfacts" | "openfoodfacts" | "catalog";
}

function parseIngredients(raw: unknown): string[] {
  if (typeof raw === "string") {
    return raw
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 40);
  }
  if (Array.isArray(raw)) {
    return raw.map(String).filter(Boolean).slice(0, 40);
  }
  return [];
}

function mapOffProduct(
  barcode: string,
  p: Record<string, unknown>,
  source: "openbeautyfacts" | "openfoodfacts"
): BarcodeProduct {
  const name =
    String(p.product_name || p.product_name_en || p.generic_name || "Unknown product").trim() ||
    "Unknown product";
  const brand = String(p.brands || p.brand_owner || "Unknown brand")
    .split(",")[0]
    .trim();
  const categories = String(p.categories || p.category || "skincare");
  const ingredients = parseIngredients(
    p.ingredients_text || p.ingredients_text_en || p.ingredients
  );
  const image =
    (p.image_front_url as string) ||
    (p.image_url as string) ||
    (p.image_small_url as string) ||
    undefined;

  return {
    id: `off-${barcode}`,
    name,
    brand,
    barcode,
    category: categories.split(",")[0]?.trim() || "skincare",
    price_inr: 0,
    buy_url: `https://world.openbeautyfacts.org/product/${barcode}`,
    platform: source === "openbeautyfacts" ? "Open Beauty Facts" : "Open Food Facts",
    ingredients,
    skin_types: [],
    concerns: [],
    description: String(p.generic_name || p.ingredients_text || "").slice(0, 280) || undefined,
    image_url: image,
    source,
  };
}

export async function lookupBarcodeProduct(
  barcode: string
): Promise<{ product: BarcodeProduct | null; sourceTried: string[] }> {
  const sourceTried: string[] = [];
  const clean = barcode.replace(/\D/g, "");

  // 1) Open Beauty Facts (cosmetics)
  try {
    sourceTried.push("openbeautyfacts");
    const res = await fetch(
      `https://world.openbeautyfacts.org/api/v2/product/${clean}.json`,
      { next: { revalidate: 86400 }, headers: { "User-Agent": "GlowAI/1.0 (skincare app)" } }
    );
    if (res.ok) {
      const json = (await res.json()) as { status?: number; product?: Record<string, unknown> };
      if (json.status === 1 && json.product) {
        return { product: mapOffProduct(clean, json.product, "openbeautyfacts"), sourceTried };
      }
    }
  } catch (e) {
    console.warn("[barcode] Open Beauty Facts failed", e);
  }

  // 2) Open Food Facts fallback (some beauty items are listed there)
  try {
    sourceTried.push("openfoodfacts");
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v0/product/${clean}.json`,
      { next: { revalidate: 86400 }, headers: { "User-Agent": "GlowAI/1.0 (skincare app)" } }
    );
    if (res.ok) {
      const json = (await res.json()) as { status?: number; product?: Record<string, unknown> };
      if (json.status === 1 && json.product) {
        return { product: mapOffProduct(clean, json.product, "openfoodfacts"), sourceTried };
      }
    }
  } catch (e) {
    console.warn("[barcode] Open Food Facts failed", e);
  }

  return { product: null, sourceTried };
}
