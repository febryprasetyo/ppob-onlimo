import { TopupProduct } from "./types";

export const DEFAULT_EMONEY_QUICK_AMOUNTS = [
  20000, 25000, 50000, 100000, 150000, 200000, 300000, 500000,
] as const;

export type EmoneyMatchType = "FIXED" | "VARIABLE" | "NONE";

export interface EmoneyResolution {
  product: TopupProduct | null;
  matchType: EmoneyMatchType;
  fixedProduct: TopupProduct | null;
  variableProduct: TopupProduct | null;
}

export interface EmoneyQuickOption {
  amount: number;
  fixedProduct: TopupProduct | null;
}

/**
 * Extract the top-up nominal (in IDR) from a fixed prepaid E-Money product.
 * Returns null for postpaid/variable products or if no valid nominal (>= 1000) can be parsed.
 */
export function extractEmoneyFixedNominal(
  product: Pick<TopupProduct, "sku" | "name" | "flow_type" | "nominal_type">
): number | null {
  if (product.flow_type !== "PREPAID" || product.nominal_type !== "FIXED") {
    return null;
  }

  const name = product.name || "";
  let parsed: number | null = null;

  // 1. Dot/comma thousands format (e.g. "DANA 20.000", "Go Pay 103.000", "DANA 1.000.000", "OVO 50,000")
  const thousandsMatch = name.match(/\b(\d{1,3}(?:[.,]\d{3})+)\b/);
  if (thousandsMatch) {
    parsed = Number.parseInt(thousandsMatch[1].replace(/[.,]/g, ""), 10);
  }

  // 2. Shorthand k / rb format (e.g. "50k", "25rb", "25.5k")
  if (parsed === null) {
    const shorthandMatch = name.match(/\b(\d+(?:[.,]\d+)?)\s*(?:k|rb)\b/i);
    if (shorthandMatch) {
      const value = Number.parseFloat(shorthandMatch[1].replace(",", "."));
      if (Number.isFinite(value)) {
        parsed = Math.round(value * 1000);
      }
    }
  }

  // 3. Raw 4+ digit number in product name
  if (parsed === null) {
    const rawDigitsMatch = name.match(/\b(\d{4,})\b/);
    if (rawDigitsMatch) {
      parsed = Number.parseInt(rawDigitsMatch[1], 10);
    }
  }

  // 4. Fallback to trailing digits in SKU (e.g. "dana50" -> 50000, "dana50000" -> 50000)
  if (parsed === null) {
    const skuMatch = (product.sku || "").match(/(\d+)$/);
    if (skuMatch) {
      const num = Number.parseInt(skuMatch[1], 10);
      if (num >= 1000) {
        parsed = num;
      } else if (num >= 1 && num <= 10000) {
        parsed = num * 1000;
      }
    }
  }

  if (parsed === null || !Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1000) {
    return null;
  }

  return parsed;
}

function getBrandEmoneyProducts(products: TopupProduct[], brand: string) {
  const normalizedBrand = brand.trim().toUpperCase();
  const brandProducts = products.filter(
    (p) =>
      p.category === "EMONEY" &&
      p.is_active &&
      p.brand.toUpperCase() === normalizedBrand
  );

  const fixedProducts = brandProducts
    .filter((p) => p.flow_type === "PREPAID" && p.nominal_type === "FIXED")
    .sort((a, b) => Number(a.catalog_price) - Number(b.catalog_price));

  const variableProduct =
    brandProducts.find(
      (p) => p.flow_type === "POSTPAID" && p.nominal_type === "VARIABLE"
    ) ?? null;

  return { fixedProducts, variableProduct };
}

/**
 * Resolve the best active E-Money SKU for a given brand and nominal amount.
 * Prefers the cheapest active FIXED prepaid SKU matching the nominal,
 * and falls back to the active VARIABLE postpaid (Bebas Nominal) SKU.
 */
export function resolveEmoneyProductForAmount(
  products: TopupProduct[],
  brand: string,
  amount: number
): EmoneyResolution {
  const { fixedProducts, variableProduct } = getBrandEmoneyProducts(products, brand);

  if (Number.isFinite(amount) && amount > 0) {
    const fixedProduct =
      fixedProducts.find((p) => extractEmoneyFixedNominal(p) === amount) ?? null;
    if (fixedProduct) {
      return {
        product: fixedProduct,
        matchType: "FIXED",
        fixedProduct,
        variableProduct,
      };
    }
  }

  if (variableProduct) {
    return {
      product: variableProduct,
      matchType: "VARIABLE",
      fixedProduct: null,
      variableProduct,
    };
  }

  return {
    product: null,
    matchType: "NONE",
    fixedProduct: null,
    variableProduct: null,
  };
}

/**
 * Build quick-select nominal buttons for an E-Money brand by merging
 * default quick amounts with any active fixed prepaid nominals for that brand.
 */
export function buildEmoneyQuickOptions(
  products: TopupProduct[],
  brand: string,
  baseAmounts: readonly number[] = DEFAULT_EMONEY_QUICK_AMOUNTS
): EmoneyQuickOption[] {
  const { fixedProducts } = getBrandEmoneyProducts(products, brand);
  const fixedByNominal = new Map<number, TopupProduct>();

  for (const product of fixedProducts) {
    const nominal = extractEmoneyFixedNominal(product);
    if (nominal !== null && !fixedByNominal.has(nominal)) {
      fixedByNominal.set(nominal, product);
    }
  }

  const allAmounts = new Set<number>([...baseAmounts, ...fixedByNominal.keys()]);

  return Array.from(allAmounts)
    .filter((amt) => Number.isFinite(amt) && amt > 0)
    .sort((a, b) => a - b)
    .map((amount) => ({
      amount,
      fixedProduct: fixedByNominal.get(amount) ?? null,
    }));
}
