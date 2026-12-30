import { NextResponse } from "next/server";
import { getMissingPriceError } from "@/lib/invoice-pricing";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  formatRecurringInvoiceDescription,
  roundUpToThousand,
} from "@/lib/recurring-helper";

interface AssetPriceRow {
  price: number | string | null;
  default_sku: string | null;
  nama_stasiun: string;
}

interface RecurringCalcRow {
  id: number;
  nama_lokasi: string;
  default_sku: string;
  group_name: string;
  category: string | null;
  price: number | string | null;
}

function parsePositiveIntIds(value: unknown): number[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  const ids: number[] = [];
  for (const item of value) {
    if (typeof item !== "number" || !Number.isInteger(item) || item <= 0) {
      return null;
    }
    ids.push(item);
  }
  return Array.from(new Set(ids));
}

export async function POST(req: Request) {
  let session = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Payload tidak valid" },
        { status: 400 }
      );
    }

    const validOrbitIds = parsePositiveIntIds(body.selected_orbit_ids);
    const validPlnIds = parsePositiveIntIds(body.selected_pln_ids);
    const validRecurringIds = parsePositiveIntIds(body.selected_recurring_ids);

    if (
      validOrbitIds === null ||
      validPlnIds === null ||
      validRecurringIds === null
    ) {
      return NextResponse.json(
        { error: "Daftar ID yang dipilih harus berupa bilangan bulat positif" },
        { status: 400 }
      );
    }

    // 1. Get Selected PLN assets
    let plnAssets: AssetPriceRow[] = [];
    if (validPlnIds.length > 0) {
      plnAssets = await db("assets_pln")
        .leftJoin(
          "digiflazz_products",
          "assets_pln.default_sku",
          "digiflazz_products.buyer_sku_code"
        )
        .whereIn("assets_pln.id", validPlnIds)
        .select("digiflazz_products.price", "assets_pln.default_sku", "assets_pln.nama_stasiun");
    }

    // 2. Get Selected Orbit assets
    let orbitAssets: AssetPriceRow[] = [];
    if (validOrbitIds.length > 0) {
      orbitAssets = await db("assets_orbit")
        .leftJoin(
          "digiflazz_products",
          "assets_orbit.default_sku",
          "digiflazz_products.buyer_sku_code"
        )
        .whereIn("assets_orbit.id", validOrbitIds)
        .select("digiflazz_products.price", "assets_orbit.default_sku", "assets_orbit.nama_stasiun");
    }

    // 3. Get Selected Recurring targets
    let recurringRows: RecurringCalcRow[] = [];
    if (validRecurringIds.length > 0) {
      recurringRows = await db("recurring_targets")
        .innerJoin(
          "recurring_groups",
          "recurring_targets.group_id",
          "recurring_groups.id"
        )
        .leftJoin(
          "digiflazz_products",
          "recurring_targets.default_sku",
          "digiflazz_products.buyer_sku_code"
        )
        .whereIn("recurring_targets.id", validRecurringIds)
        .andWhere("recurring_targets.is_active", true)
        .andWhere("recurring_groups.is_active", true)
        .select(
          "recurring_targets.id",
          "recurring_targets.nama_lokasi",
          "recurring_targets.default_sku",
          "recurring_groups.name as group_name",
          "digiflazz_products.category",
          "digiflazz_products.price"
        )
        .orderBy("recurring_groups.name", "asc")
        .orderBy("recurring_targets.nama_lokasi", "asc");
    }

    const missingPriceError = getMissingPriceError([
      ...plnAssets.map((a) => ({ name: a.nama_stasiun, sku: a.default_sku, price: a.price })),
      ...orbitAssets.map((a) => ({ name: a.nama_stasiun, sku: a.default_sku, price: a.price })),
      ...recurringRows.map((t) => ({ name: t.nama_lokasi, sku: t.default_sku, price: t.price })),
    ]);
    if (missingPriceError) {
      return NextResponse.json({ error: missingPriceError }, { status: 400 });
    }

    const calculateGroupTotal = (assets: AssetPriceRow[]) => {
      let total = 0;
      for (const asset of assets) {
        const price = Number(asset.price);
        total += roundUpToThousand(price);
      }
      return total;
    };

    const recurringBreakdown = recurringRows.map((row) => {
      const price = Number(row.price || 0);
      const rounded_price = roundUpToThousand(price);
      return {
        id: row.id,
        nama_lokasi: row.nama_lokasi,
        group_name: row.group_name,
        sku: row.default_sku,
        description: formatRecurringInvoiceDescription(
          row.category,
          row.nama_lokasi
        ),
        price,
        rounded_price,
      };
    });

    const plnTotal = calculateGroupTotal(plnAssets);
    const orbitTotal = calculateGroupTotal(orbitAssets);
    const recurringTotal = recurringBreakdown.reduce(
      (sum, item) => sum + item.rounded_price,
      0
    );
    const adminFee = 1332;

    return NextResponse.json({
      success: true,
      data: {
        plnTotal,
        orbitTotal,
        recurringTotal,
        adminFee,
        recurringBreakdown,
      },
    });
  } catch (error) {
    console.error("Calculate Total Error:", error);
    return NextResponse.json(
      { error: "Gagal menghitung estimasi total pengajuan" },
      { status: 500 }
    );
  }
}
