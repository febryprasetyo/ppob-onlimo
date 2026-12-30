import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { digiflazzRequest } from "@/lib/digiflazzHelper";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { asset_id, sku } = await req.json();

    const asset = await db("assets_orbit").where("id", asset_id).first();
    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const ref_id = `ORB-${Date.now()}`;

    // Create record in DB
    await db("trx_orbit").insert({
      ref_id,
      asset_id,
      sku,
      price: 0,
      status: "PENDING",
    });

    // Request to Digiflazz
    const result = await digiflazzRequest(sku, asset.phone_number, ref_id);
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

    await db("trx_orbit").where({ ref_id }).update({
      status,
      sn_ref: data.sn || "",
      price: data.price || 0,
      message: detailedMessage,
      raw_response: JSON.stringify(result),
      updated_at: db.fn.now()
    });

    // Update asset status
    await db("assets_orbit").where({ id: asset_id }).update({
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
        price: data.price
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
