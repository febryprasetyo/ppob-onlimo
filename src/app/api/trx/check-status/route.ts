import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getBookYear, getClosing } from "@/lib/book-year";
import { getDigiflazzSign } from "@/lib/digiflazz-signer";
import { DIGIFLAZZ_CONFIG } from "@/lib/digiflazz-config";
import { parseDigiflazzStatus } from "@/lib/recurring-helper";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function getSafeSession() {
  try {
    return await getSession();
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const session = await getSafeSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const { searchParams } = new URL(req.url);
  let refId = searchParams.get("ref_id");
  const assetId = searchParams.get("asset_id");
  const targetId = searchParams.get("target_id");
  const type = searchParams.get("type"); // PLN, ORBIT, or RECURRING

  if ((!refId && !assetId && !targetId) || !type) {
    return NextResponse.json(
      { error: "ref_id (or asset_id / target_id) and type are required" },
      { status: 400 }
    );
  }

  if (type !== "PLN" && type !== "ORBIT" && type !== "RECURRING") {
    return NextResponse.json({ error: "Invalid transaction type" }, { status: 400 });
  }

  if (refId && (!/^[A-Za-z0-9_-]{3,64}$/.test(refId))) {
    return NextResponse.json({ error: "Invalid ref_id format" }, { status: 400 });
  }

  const lookupEntityId = targetId || assetId;
  if (lookupEntityId && !/^\d+$/.test(lookupEntityId)) {
    return NextResponse.json({ error: "Invalid target_id or asset_id" }, { status: 400 });
  }

  try {
    if (type === "RECURRING") {
      let trx;
      if (refId) {
        trx = await db("trx_recurring").where("ref_id", refId).first();
      } else if (lookupEntityId) {
        trx = await db("trx_recurring")
          .where("target_id", Number(lookupEntityId))
          .orderBy("created_at", "desc")
          .first();
        if (trx) refId = trx.ref_id;
      }

      if (!trx || !refId) {
        return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
      }

      if (trx.status === "SUCCESS") {
        return NextResponse.json({
          success: true,
          ref_id: refId,
          status: trx.status,
          trx,
          data: {
            status: "Sukses",
            sn: trx.sn_ref,
            price: Number(trx.price || 0),
            message: trx.message,
          },
        });
      }

      if (trx.status !== "PENDING" && (await getClosing(getBookYear(trx.created_at)))) {
        return NextResponse.json(
          { error: "Tahun buku transaksi ini sudah ditutup" },
          { status: 409 }
        );
      }

      const sign = getDigiflazzSign(refId);
      const payload = {
        username: DIGIFLAZZ_CONFIG.username,
        ref_id: refId,
        sign,
      };

      const response = await fetch("https://api.digiflazz.com/v1/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const resJson = await response.json();
      const data = resJson.data || {};
      const finalStatus =
        data.rc || data.status ? parseDigiflazzStatus(data) : trx.status;

      if (finalStatus !== trx.status || data.sn) {
        const updateData = {
          status: finalStatus,
          sn_ref: data.sn || trx.sn_ref,
          price: data.price || trx.price,
          message: data.message || trx.message,
          raw_response: JSON.stringify(resJson),
          updated_at: db.fn.now(),
        };

        await db("trx_recurring").where({ ref_id: refId }).update(updateData);
        await db("recurring_targets").where({ id: trx.target_id }).update({
          last_trx_status: finalStatus,
          last_trx_at: db.fn.now(),
          updated_at: db.fn.now(),
        });

        const updatedTrx = await db("trx_recurring").where({ ref_id: refId }).first();

        return NextResponse.json({
          success: true,
          ref_id: refId,
          status: finalStatus,
          trx: updatedTrx || { ...trx, ...updateData },
          data,
        });
      }

      return NextResponse.json({
        success: true,
        ref_id: refId,
        status: trx.status,
        trx,
        data,
      });
    }

    const table = type === "PLN" ? "trx_pln" : "trx_orbit";
    let trx;

    if (refId) {
      trx = await db(table).where("ref_id", refId).first();
    } else if (lookupEntityId) {
      trx = await db(table)
        .where("asset_id", Number(lookupEntityId))
        .orderBy("created_at", "desc")
        .first();
      if (trx) refId = trx.ref_id;
    }

    if (!trx || !refId) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    // Always fetch latest from Digiflazz for "PENDING"
    if (trx.status !== "PENDING" && (await getClosing(getBookYear(trx.created_at)))) {
      return NextResponse.json(
        { error: "Tahun buku transaksi ini sudah ditutup" },
        { status: 409 }
      );
    }

    const sign = getDigiflazzSign(refId);
    const payload = {
      username: DIGIFLAZZ_CONFIG.username,
      ref_id: refId,
      sign: sign
    };

    console.log(`>>> CHECK STATUS REQUEST (${type}):`, JSON.stringify(payload, null, 2));

    const response = await fetch("https://api.digiflazz.com/v1/transaction", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const resJson = await response.json();
    const data = resJson.data || {};
    console.log(`<<< CHECK STATUS RESPONSE (${type}):`, JSON.stringify(resJson, null, 2));

    // Update DB if status changed
    const rc = String(data.rc || "").trim();
    const statusStr = String(data.status || "").toLowerCase().trim();

    let finalStatus = trx.status;
    if (rc === "00" || statusStr === "sukses" || statusStr === "success") {
      finalStatus = "SUCCESS";
    } else if (rc === "03" || statusStr === "pending" || statusStr === "proses") {
      finalStatus = "PENDING";
    } else if (rc || statusStr === "gagal" || statusStr === "batal" || statusStr === "failed") {
      finalStatus = "FAILED";
    }

    if (finalStatus !== trx.status || data.sn) {
      console.log(`[Check Status] Updating ${refId} status to ${finalStatus} (RC: ${data.rc})`);

      const updateData: Record<string, unknown> = {
        status: finalStatus,
        price: data.price || trx.price,
        message: data.message || trx.message,
        raw_response: JSON.stringify(resJson),
        updated_at: db.fn.now()
      };

      if (type === "PLN") {
        updateData.token_sn = data.sn || trx.token_sn;
      } else {
        updateData.sn_ref = data.sn || trx.sn_ref;
      }

      await db(table).where({ ref_id: refId }).update(updateData);

      // Update asset status
      const assetTable = type === "PLN" ? "assets_pln" : "assets_orbit";
      await db(assetTable).where({ id: trx.asset_id }).update({
        last_trx_status: finalStatus,
        last_trx_at: db.fn.now()
      });
      
      return NextResponse.json({ 
        success: true, 
        ref_id: refId,
        status: finalStatus,
        data: data 
      });
    }

    return NextResponse.json({ 
      success: true, 
      ref_id: refId,
      status: trx.status,
      data: data 
    });

  } catch (error) {
    console.error("Check Status Error:", error);
    return NextResponse.json({ error: "Gagal memeriksa status transaksi" }, { status: 500 });
  }
}
