import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  formatRecurringInvoiceDescription,
  roundUpToThousand,
} from "@/lib/recurring-helper";

interface RecurringTargetRow {
  id: number;
  group_id: number;
  group_name: string;
  nama_lokasi: string;
  customer_no: string;
  default_sku: string;
  product_name: string | null;
  category: string | null;
  price: number | string | null;
}

export async function GET() {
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
    const rows = (await db("recurring_targets")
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
      .where("recurring_targets.is_active", true)
      .andWhere("recurring_groups.is_active", true)
      .select(
        "recurring_targets.id",
        "recurring_targets.group_id",
        "recurring_groups.name as group_name",
        "recurring_targets.nama_lokasi",
        "recurring_targets.customer_no",
        "recurring_targets.default_sku",
        "digiflazz_products.product_name",
        "digiflazz_products.category",
        "digiflazz_products.price"
      )
      .orderBy("recurring_groups.name", "asc")
      .orderBy("recurring_targets.nama_lokasi", "asc")) as RecurringTargetRow[];

    const data = rows.map((row) => {
      const price = Number(row.price || 0);
      return {
        id: row.id,
        group_id: row.group_id,
        group_name: row.group_name,
        nama_lokasi: row.nama_lokasi,
        customer_no: row.customer_no,
        default_sku: row.default_sku,
        product_name: row.product_name || row.default_sku,
        category: row.category || null,
        price,
        rounded_price: roundUpToThousand(price),
        invoice_description: formatRecurringInvoiceDescription(
          row.category,
          row.nama_lokasi
        ),
      };
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Finance Recurring Targets Error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar layanan berkala" },
      { status: 500 }
    );
  }
}
