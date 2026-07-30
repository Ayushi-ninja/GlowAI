import type { CuratedProduct } from "@/types/glowai";
import raw from "@/data/products.json";

const catalog = raw as CuratedProduct[];

export function getProductCatalog(): CuratedProduct[] {
  return catalog;
}

export function formatCatalogForPrompt(products: CuratedProduct[]): string {
  return JSON.stringify(products, null, 2);
}
