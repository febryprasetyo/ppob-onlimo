import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";

const ALLOWED_PLN_SKUS = new Set(["pln20", "pln50", "pln100", "pln200"]);

export async function POST(req: Request) {
  // TODO(security): Add CSRF token validation and API rate limiting across authenticated POST routes.
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const {
      nama_stasiun,
      meter_number,
      operator_wa,
      customer_name,
      segment_power,
      default_sku,
      provinsi,
      kabupaten,
      detail_lokasi,
      keterangan,
    } = await req.json();

    if (!nama_stasiun || !meter_number || !operator_wa) {
      return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });
    }

    const requestedSku =
      typeof default_sku === "string" ? default_sku.trim().toLowerCase() : "";
    const validatedSku = requestedSku || "pln100";
    if (!ALLOWED_PLN_SKUS.has(validatedSku)) {
      return NextResponse.json({ error: "SKU PLN tidak valid" }, { status: 400 });
    }

    const [id] = await db("assets_pln")
      .insert({
        nama_stasiun,
        meter_number,
        operator_wa,
        customer_name,
        segment_power,
        default_sku: validatedSku,
        provinsi,
        kabupaten,
        detail_lokasi,
        keterangan,
      })
      .returning("id");

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Create PLN Asset Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan aset PLN" },
      { status: 500 }
    );
  }
}
