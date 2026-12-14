import crypto from "crypto";
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { digiflazzRequest } from "@/lib/digiflazzHelper";
import { isValidSku, parseDigiflazzStatus } from "@/lib/recurring-helper";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function getSafeSession() {
  try {
    return await getSession();
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const session = await getSafeSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  // TODO(security): Validate CSRF token & rate limit when app-wide middleware is introduced

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid" }, { status: 400 });
  }

  try {
    const targetId = Number(body.target_id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: "ID target tidak valid" }, { status: 400 });
    }

    const target = await db("recurring_targets")
      .join("recurring_groups", "recurring_targets.group_id", "recurring_groups.id")
      .where("recurring_targets.id", targetId)
      .select(
        "recurring_targets.*",
        "recurring_groups.name as group_name"
      )
      .first();

    if (!target) {
      return NextResponse.json({ error: "Target tidak ditemukan" }, { status: 404 });
    }
    if (!target.is_active) {
      return NextResponse.json({ error: "Target dalam status nonaktif" }, { status: 400 });
    }

    const sku =
      body.sku !== undefined && body.sku !== null && body.sku !== ""
        ? String(body.sku).trim()
        : String(target.default_sku || "").trim();

    if (!isValidSku(sku)) {
      return NextResponse.json({ error: "Format SKU tidak valid" }, { status: 400 });
    }

    const product = await db("digiflazz_products")
      .where("buyer_sku_code", sku)
      .where("buyer_product_status", true)
      .where("seller_product_status", true)
      .first();

    if (!product) {
      return NextResponse.json(
        { error: "SKU produk tidak ditemukan atau sedang nonaktif" },
        { status: 400 }
      );
    }

    const ref_id = `REC-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const catalogPrice = Number(product.price || 0);
    const executedBy = typeof session.username === "string" ? session.username : null;

    await db("trx_recurring").insert({
      ref_id,
      target_id: target.id,
      group_id: target.group_id,
      group_name_snapshot: target.group_name,
      lokasi_snapshot: target.nama_lokasi,
      customer_no: target.customer_no,
      sku,
      product_name_snapshot: product.product_name,
      price: catalogPrice,
      status: "PENDING",
      is_billed: false,
      executed_by: executedBy,
    });

    interface DigiflazzTrxResponse {
      data?: {
        rc?: unknown;
        status?: unknown;
        sn?: string;
        price?: number;
        message?: string;
      };
    }

    let result: DigiflazzTrxResponse;
    try {
      result = await digiflazzRequest(sku, target.customer_no, ref_id);
    } catch (providerErr) {
      console.error(`[POST /api/trx/recurring] Provider error for ${ref_id}:`, providerErr);
      await db("trx_recurring").where({ ref_id }).update({
        status: "FAILED",
        message: "Gagal menghubungi provider Digiflazz",
        updated_at: db.fn.now(),
      });
      await db("recurring_targets").where({ id: target.id }).update({
        last_trx_status: "FAILED",
        last_trx_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
      return NextResponse.json(
        { error: "Gagal menghubungi provider transaksi" },
        { status: 502 }
      );
    }

    const data = result?.data || {};
    const status = parseDigiflazzStatus(data);
    const rc = String(data.rc || "").trim();

    const detailedMessage = data.message
      ? rc && rc !== "00" && !String(data.message).includes("RC")
        ? `${data.message} (RC ${rc})`
        : String(data.message)
      : status === "FAILED"
        ? rc
          ? `Transaksi Gagal (RC ${rc})`
          : "Transaksi Gagal"
        : "Transaksi Diproses";

    const finalPrice =
      data.price !== undefined && data.price !== null && Number(data.price) > 0
        ? Number(data.price)
        : catalogPrice;

    await db("trx_recurring").where({ ref_id }).update({
      status,
      sn_ref: data.sn || "",
      price: finalPrice,
      message: detailedMessage,
      raw_response: JSON.stringify(result),
      updated_at: db.fn.now(),
    });

    await db("recurring_targets").where({ id: target.id }).update({
      last_trx_status: status,
      last_trx_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

    return NextResponse.json({
      success: true,
      ref_id,
      status,
      data: {
        ref_id,
        status: data.status || status,
        trx_status: status,
        rc: data.rc,
        sn: data.sn || "",
        message: detailedMessage,
        price: finalPrice,
        sku,
        product_name: product.product_name,
        group_name: target.group_name,
        nama_lokasi: target.nama_lokasi,
        customer_no: target.customer_no,
      },
    });
  } catch (error) {
    console.error("[POST /api/trx/recurring] Error:", error);
    return NextResponse.json({ error: "Gagal memproses transaksi layanan berkala" }, { status: 500 });
  }
}
