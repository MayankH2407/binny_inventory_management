import { query } from '../config/database';

/**
 * Highest serial already used by any SKU of the form `${prefix}<digits>${suffix}`.
 *
 * Must be given SKUs regardless of the product's CURRENT colour / name fields:
 * those can be edited after creation while the SKU keeps its old text (e.g.
 * colour BLACK renamed to BLACK/RED still owns ...-01-BLACK).
 */
export function maxSkuSerial(skus: Iterable<string>, prefix: string, suffix: string): number {
  let max = 0;
  for (const sku of skus) {
    if (!sku.startsWith(prefix) || !sku.endsWith(suffix)) continue;
    const middle = sku.slice(prefix.length, sku.length - suffix.length);
    if (/^\d+$/.test(middle)) max = Math.max(max, parseInt(middle, 10));
  }
  return max;
}

/**
 * Generate SKU in format: {Section}-{ArticleName}-{Category}-{Serial}-{Colour}
 * e.g., HAWAII-BUSKER-GENTS-01-WHITE
 * Serial is the highest one already used by a matching SKU, plus one (not
 * COUNT(*), since serials become non-contiguous when products are deleted).
 *
 * `run` lets a caller inside a transaction see its own uncommitted inserts.
 */
export async function generateSku(
  section: string,
  articleName: string,
  category: string,
  colour: string,
  run: (text: string, values: unknown[]) => Promise<{ rows: Array<{ sku: string }> }> = query
): Promise<string> {
  const normSection = section.trim().toUpperCase().replace(/\s+/g, '-');
  const normArticle = articleName.trim().toUpperCase().replace(/\s+/g, '-');
  const normCategory = category.trim().toUpperCase().replace(/\s+/g, '-');
  const normColour = colour.trim().toUpperCase().replace(/\s+/g, '-');

  const prefix = `${normSection}-${normArticle}-${normCategory}-`;
  const suffix = `-${normColour}`;

  // Look up by SKU text, not by the product's colour column (see maxSkuSerial).
  const skusResult = await run(
    'SELECT sku FROM products WHERE left(sku, length($1)) = $1',
    [prefix]
  );

  const taken = new Set<string>(skusResult.rows.map((r) => r.sku));
  const maxSerial = maxSkuSerial(taken, prefix, suffix);

  // max+1, then probe upward for the first free SKU (belt-and-braces).
  let serial = maxSerial + 1;
  let sku = `${prefix}${String(serial).padStart(2, '0')}${suffix}`;
  while (taken.has(sku)) {
    serial += 1;
    sku = `${prefix}${String(serial).padStart(2, '0')}${suffix}`;
  }
  return sku;
}
