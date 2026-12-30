import { NextResponse } from "next/server";
import { getMissingPriceError } from "@/lib/invoice-pricing";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getClosing } from "@/lib/book-year";
import {
  formatRecurringInvoiceDescription,
  roundUpToThousand,
} from "@/lib/recurring-helper";

interface AssetInvoiceRow {
  price: number | string | null;
  default_sku: string | null;
  nama_stasiun: string;
  product_name: string | null;
}

interface RecurringInvoiceRow {
  id: number;
  nama_lokasi: string;
  default_sku: string;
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
  // TODO(security): Validate CSRF token & rate limit when app-wide middleware is introduced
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

    const periodMonth = Number(body.period_month);
    const periodYear = Number(body.period_year);
    const uniqueCode = Number(body.unique_code ?? 0);

    if (
      !Number.isInteger(periodMonth) ||
      periodMonth < 1 ||
      periodMonth > 12 ||
      !Number.isInteger(periodYear) ||
      periodYear < 2000 ||
      periodYear > 2100
    ) {
      return NextResponse.json(
        { error: "Periode bulan dan tahun tidak valid" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(uniqueCode) || uniqueCode < 0) {
      return NextResponse.json(
        { error: "Kode unik harus berupa bilangan bulat non-negatif" },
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

    if (
      validOrbitIds.length === 0 &&
      validPlnIds.length === 0 &&
      validRecurringIds.length === 0
    ) {
      return NextResponse.json(
        { error: "Pilih minimal 1 aset atau Internet CCTV untuk diajukan" },
        { status: 400 }
      );
    }

    if (await getClosing(periodYear)) {
      return NextResponse.json(
        { error: `Tahun buku ${periodYear} sudah ditutup, pengajuan baru tidak bisa dibuat` },
        { status: 409 }
      );
    }

    // 1. Get Selected PLN assets joined with digiflazz_products to get current prices
    let plnAssets: AssetInvoiceRow[] = [];
    if (validPlnIds.length > 0) {
      plnAssets = await db("assets_pln")
        .leftJoin(
          "digiflazz_products",
          "assets_pln.default_sku",
          "digiflazz_products.buyer_sku_code"
        )
        .whereIn("assets_pln.id", validPlnIds)
        .select(
          "digiflazz_products.price",
          "assets_pln.default_sku",
          "assets_pln.nama_stasiun",
          "digiflazz_products.product_name"
        );
    }

    // 2. Get Selected Orbit assets ONLY if IDs provided
    let orbitAssets: AssetInvoiceRow[] = [];
    if (validOrbitIds.length > 0) {
      orbitAssets = await db("assets_orbit")
        .leftJoin(
          "digiflazz_products",
          "assets_orbit.default_sku",
          "digiflazz_products.buyer_sku_code"
        )
        .whereIn("assets_orbit.id", validOrbitIds)
        .select(
          "digiflazz_products.price",
          "assets_orbit.default_sku",
          "assets_orbit.nama_stasiun",
          "digiflazz_products.product_name"
        );
    }

    // 3. Get Selected Recurring targets
    let recurringTargets: RecurringInvoiceRow[] = [];
    if (validRecurringIds.length > 0) {
      recurringTargets = await db("recurring_targets")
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
          "digiflazz_products.category",
          "digiflazz_products.price"
        )
        .orderBy("recurring_groups.name", "asc")
        .orderBy("recurring_targets.nama_lokasi", "asc");
    }

    if (
      plnAssets.length === 0 &&
      orbitAssets.length === 0 &&
      recurringTargets.length === 0
    ) {
      return NextResponse.json(
        { error: "Tidak ada aset atau Internet CCTV valid yang ditemukan" },
        { status: 400 }
      );
    }

    const missingPriceError = getMissingPriceError([
      ...plnAssets.map((a) => ({ name: a.nama_stasiun, sku: a.default_sku, price: a.price })),
      ...orbitAssets.map((a) => ({ name: a.nama_stasiun, sku: a.default_sku, price: a.price })),
      ...recurringTargets.map((t) => ({ name: t.nama_lokasi, sku: t.default_sku, price: t.price })),
    ]);
    if (missingPriceError) {
      return NextResponse.json({ error: missingPriceError }, { status: 400 });
    }

    // Helper to group PLN & Orbit assets by SKU
    const groupAssets = (assets: AssetInvoiceRow[]) => {
      const groups: Record<
        string,
        { count: number; total: number; price: number; name: string }
      > = {};

      for (const asset of assets) {
        const sku = asset.default_sku || "unknown";
        if (!groups[sku]) {
          groups[sku] = {
            count: 0,
            total: 0,
            price: Number(asset.price || 0),
            name: asset.product_name || sku,
          };
        }

        const price = Number(asset.price);
        const roundedUp = roundUpToThousand(price);

        groups[sku].count++;
        groups[sku].total += roundedUp;
      }
      return groups;
    };

    const plnGroups = groupAssets(plnAssets);
    const orbitGroups = groupAssets(orbitAssets);

    let calculatedTotal = 0;
    for (const group of Object.values(plnGroups)) calculatedTotal += group.total;
    for (const group of Object.values(orbitGroups)) calculatedTotal += group.total;

    const recurringItems = recurringTargets.map((t) => {
      const roundedUp = roundUpToThousand(Number(t.price || 0));
      calculatedTotal += roundedUp;
      return {
        category: "RECURRING",
        description: formatRecurringInvoiceDescription(t.category, t.nama_lokasi),
        quantity: 1,
        unit_price: roundedUp,
        total_price: roundedUp,
      };
    });

    const adminFee = 1332;
    calculatedTotal += adminFee;
    calculatedTotal += uniqueCode;

    // Generate Invoice No: INV/YYYYMM/001
    const monthStr = String(periodMonth).padStart(2, "0");
    const periodStr = `${periodYear}${monthStr}`;
    const lastInvoice = await db("invoices")
      .whereRaw("invoice_no LIKE ?", [`INV/${periodStr}/%`])
      .orderBy("invoice_no", "desc")
      .first();

    let seq = 1;
    if (lastInvoice) {
      const lastSeq = parseInt(lastInvoice.invoice_no.split("/")[2], 10);
      if (!Number.isNaN(lastSeq)) {
        seq = lastSeq + 1;
      }
    }
    const invoiceNo = `INV/${periodStr}/${String(seq).padStart(3, "0")}`;

    const [invoice] = await db.transaction(async (trx) => {
      const [inv] = await trx("invoices")
        .insert({
          invoice_no: invoiceNo,
          period: `${periodYear}-${monthStr}-01`,
          total_amount: calculatedTotal,
          unique_code: uniqueCode,
          status: "UNPAID",
        })
        .returning("*");

      const items: Array<{
        invoice_id: string;
        category: string;
        description: string;
        quantity: number;
        unit_price: number;
        total_price: number;
      }> = [];

      // Process PLN Groups
      for (const [sku, group] of Object.entries(plnGroups)) {
        const unitPrice = group.total / group.count;
        items.push({
          invoice_id: inv.id,
          category: "PLN",
          description: `Pengajuan Saldo ${sku.toUpperCase()} - ${group.count} Stasiun`,
          quantity: group.count,
          unit_price: unitPrice,
          total_price: group.total,
        });
      }

      // Process Orbit Groups
      for (const [sku, group] of Object.entries(orbitGroups)) {
        const unitPrice = group.total / group.count;
        items.push({
          invoice_id: inv.id,
          category: "ORBIT",
          description: `Pengajuan Paket Data ${sku.toUpperCase()} - ${group.count} Stasiun`,
          quantity: group.count,
          unit_price: unitPrice,
          total_price: group.total,
        });
      }

      // Process Recurring Targets individually
      for (const item of recurringItems) {
        items.push({
          invoice_id: inv.id,
          ...item,
        });
      }

      // Add Admin Fee
      items.push({
        invoice_id: inv.id,
        category: "ADMIN",
        description: "Biaya Admin Bank",
        quantity: 1,
        unit_price: adminFee,
        total_price: adminFee,
      });

      // Add Unique Code
      if (uniqueCode > 0) {
        items.push({
          invoice_id: inv.id,
          category: "UNIQUE_CODE",
          description: "Kode Unik Transaksi",
          quantity: 1,
          unit_price: uniqueCode,
          total_price: uniqueCode,
        });
      }

      await trx("invoice_items").insert(items);
      return [inv];
    });

    return NextResponse.json({ success: true, invoice });
  } catch (error) {
    console.error("Generate Invoice Error:", error);
    return NextResponse.json(
      { error: "Gagal membuat pengajuan invoice" },
      { status: 500 }
    );
  }
}
