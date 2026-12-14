import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { digiflazzRequest } from "@/lib/digiflazzHelper";

const ALLOWED_PLN_SKUS = new Set([
  "pln20",
  "pln50",
  "pln100",
  "pln200",
  "pln500",
  "pln1000",
]);

export async function POST(req: Request) {
  // TODO(security): Add CSRF token validation and API rate limiting across authenticated POST routes.
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { asset_id, sku } = await req.json();

    const parsedAssetId = Number(asset_id);
    if (!Number.isInteger(parsedAssetId) || parsedAssetId <= 0) {
      return NextResponse.json(
        { error: "asset_id tidak valid" },
        { status: 400 }
      );
    }

    const asset = await db("assets_pln").where("id", parsedAssetId).first();
    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const normalizedSku = typeof sku === "string" ? sku.trim() : "";
    if (
      !normalizedSku ||
      (!ALLOWED_PLN_SKUS.has(normalizedSku.toLowerCase()) &&
        normalizedSku !== asset.default_sku)
    ) {
      return NextResponse.json(
        { error: "SKU PLN tidak valid" },
        { status: 400 }
      );
    }

    const ref_id = `PLN-${Date.now()}`;

    // Create record in DB
    await db("trx_pln").insert({
      ref_id,
      asset_id: parsedAssetId,
      sku: normalizedSku,
      price: 0,
      status: "PENDING",
    });

    // Request to Digiflazz
    const result = await digiflazzRequest(
      normalizedSku,
      asset.meter_number,
      ref_id
    );
    const data = result.data || {};

    // Update status based on response
    const rc = String(data.rc || "").trim();
    const statusStr = String(data.status || "").toLowerCase().trim();

    let status = "PENDING";
    if (rc === "00" || statusStr === "sukses" || statusStr === "success") {
      status = "SUCCESS";
    } else if (rc === "03" || statusStr === "pending" || statusStr === "proses") {
      status = "PENDING";
    } else if (rc || statusStr === "gagal" || statusStr === "batal" || statusStr === "failed") {
      status = "FAILED";
    }

    const detailedMessage = data.message
      ? (rc && rc !== "00" && !data.message.includes("RC") ? `${data.message} (RC ${rc})` : data.message)
      : (status === "FAILED" ? (rc ? `Transaksi Gagal (RC ${rc})` : "Transaksi Gagal") : "Transaksi Diproses");

    await db("trx_pln").where({ ref_id }).update({
      status,
      token_sn: data.sn || "",
      price: data.price || 0,
      message: detailedMessage,
      raw_response: JSON.stringify(result),
      updated_at: db.fn.now()
    });

    // Update asset status
    await db("assets_pln").where({ id: parsedAssetId }).update({
      last_trx_status: status,
      last_trx_at: db.fn.now()
    });

    return NextResponse.json({ 
      success: true, 
      ref_id, 
      data: {
        status: data.status,
        rc: data.rc,
        sn: data.sn,
        message: data.message,
        price: data.price,
        customer_no: data.customer_no,
        buyer_sku_code: data.buyer_sku_code
      }
    });
  } catch (error) {
    console.error("Transaction Error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses transaksi PLN" },
      { status: 500 }
    );
  }
}
