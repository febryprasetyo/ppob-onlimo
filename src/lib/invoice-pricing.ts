interface PricedRow {
  name: string;
  sku: string | null;
  price: number | string | null;
}

/**
 * Pesan galat bila ada stasiun atau lokasi tanpa harga katalog, atau null bila semua punya harga.
 * Tanpa pengecekan ini total pengajuan akan salah.
 */
export function getMissingPriceError(rows: PricedRow[]): string | null {
  const missing = rows.filter((row) => !Number(row.price));
  if (missing.length === 0) return null;

  const list = missing.map((row) => `${row.name} (${row.sku || "tanpa SKU"})`).join(", ");
  return `Produk tidak ada di Daftar Harga Digiflazz, ganti SKU dulu: ${list}`;
}
