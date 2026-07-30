export type Platform = "nykaa" | "amazon" | "myntra";

export function detectPlatform(url: string): Platform | null {
  if (url.includes("nykaa.com")) return "nykaa";
  if (url.includes("amazon.in")) return "amazon";
  if (url.includes("myntra.com")) return "myntra";
  return null;
}

export function appendAffiliateTag(
  url: string,
  platform: Platform
): string {
  if (!url) return url;
  const tags: Record<Platform, string | undefined> = {
    nykaa: process.env.NYKAA_AFFILIATE_TAG,
    amazon: process.env.AMAZON_AFFILIATE_TAG,
    myntra: process.env.MYNTRA_AFFILIATE_TAG,
  };
  const tag = tags[platform];
  if (!tag) return url;
  const sep = url.includes("?") ? "&" : "?";
  const params: Record<Platform, string> = {
    nykaa: `utm_source=glowai&ref=${tag}`,
    amazon: `tag=${tag}`,
    myntra: `utm_source=glowai&aff=${tag}`,
  };
  return `${url}${sep}${params[platform]}`;
}

export function processRoutineLinks(routine: any): any {
  const tag = (product: any) => {
    if (!product?.buy_url) return product;
    const platform = detectPlatform(product.buy_url);
    return {
      ...product,
      buy_url: platform
        ? appendAffiliateTag(product.buy_url, platform)
        : product.buy_url,
    };
  };
  return {
    ...routine,
    am_routine: routine.am_routine?.map((s: any) => ({
      ...s,
      primary_product: tag(s.primary_product),
      budget_alternative: tag(s.budget_alternative),
    })),
    pm_routine: routine.pm_routine?.map((s: any) => ({
      ...s,
      primary_product: tag(s.primary_product),
      budget_alternative: tag(s.budget_alternative),
    })),
  };
}
