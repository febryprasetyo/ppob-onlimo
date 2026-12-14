import { NextResponse } from "next/server";
import db from "@/lib/db";
import { sendWAMessage } from "@/lib/wahaHelper";
import { generateTRXMessage } from "@/lib/trx-helper";
import { parseDigiflazzStatus } from "@/lib/recurring-helper";

export async function POST(req: Request) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    let clientIp = forwarded ? forwarded.split(/, /)[0] : "unknown";

    // Handle IPv6-mapped IPv4 (::ffff:1.2.3.4)
    if (clientIp.startsWith("::ffff:")) {
      clientIp = clientIp.replace("::ffff:", "");
    }
    
    // Allow multiple IPs (comma separated) or default
    const allowedIps = (process.env.WHITELIST_IP || "52.74.250.133").split(",").map(ip => ip.trim());

    if (!allowedIps.includes(clientIp) && process.env.NODE_ENV === "production") {
      console.warn(`[Webhook] Unauthorized access attempt from IP: ${clientIp}`);
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const data = await req.json();
    console.log("[Webhook] Received Digiflazz Payload:", JSON.stringify(data, null, 2));

    const payload = data.data || {};
    const { ref_id, status, sn, price, message, rc } = payload;
    
    const normalizedRefId = ref_id?.toUpperCase() || "";
    const statusLower = status?.toLowerCase() || "";

    if (normalizedRefId.startsWith("PLN")) {
      // Logic for PLN
      const trx = await db("trx_pln").where("ref_id", ref_id).first();
      if (!trx) return NextResponse.json({ message: "TRX not found" });

      if (trx.status === "SUCCESS") {
        return NextResponse.json({ message: "Already processed" }, { status: 200 });
      }

      const asset = await db("assets_pln").where("id", trx.asset_id).first();

      let finalStatus = "PENDING";
      if (rc === '00' || statusLower === "success" || statusLower === "sukses" || statusLower === "berhasil") {
        finalStatus = "SUCCESS";
      } else if (rc === '03' || statusLower === "pending" || statusLower === "proses") {
        finalStatus = "PENDING";
      } else if (rc || statusLower === "fail" || statusLower === "gagal" || statusLower === "batal") {
        finalStatus = "FAILED";
      }

      const updateData: Record<string, unknown> = {
        status: finalStatus,
        token_sn: sn || trx.token_sn,
        price: price || trx.price,
        message: message || trx.message,
        raw_response: JSON.stringify(data),
        updated_at: db.fn.now(),
      };

      if (finalStatus === "SUCCESS" && asset && !trx.wa_sent_at) {
        const fullTrx = { ...trx, token_sn: sn || trx.token_sn };
        const msg = await generateTRXMessage("PLN", asset, fullTrx);
        const waSent = await sendWAMessage(asset.operator_wa, msg);
        if (waSent) {
          updateData.wa_sent_at = db.fn.now();
        }
      }

      await db("trx_pln").where("ref_id", ref_id).update(updateData);
      
      // Update asset status
      if (asset) {
        await db("assets_pln").where({ id: trx.asset_id }).update({
          last_trx_status: finalStatus,
          last_trx_at: db.fn.now()
        });
      }
    } else if (normalizedRefId.startsWith("ORB")) {
      // Logic for Orbit
      const trx = await db("trx_orbit").where("ref_id", ref_id).first();
      if (!trx) return NextResponse.json({ message: "TRX not found" });

      if (trx.status === "SUCCESS") {
        return NextResponse.json({ message: "Already processed" }, { status: 200 });
      }

      const asset = await db("assets_orbit").where("id", trx.asset_id).first();

      let finalStatus = "PENDING";
      if (rc === '00' || statusLower === "success" || statusLower === "sukses" || statusLower === "berhasil") {
        finalStatus = "SUCCESS";
      } else if (rc === '03' || statusLower === "pending" || statusLower === "proses") {
        finalStatus = "PENDING";
      } else if (rc || statusLower === "fail" || statusLower === "gagal" || statusLower === "batal") {
        finalStatus = "FAILED";
      }

      const updateData: Record<string, unknown> = {
        status: finalStatus,
        sn_ref: sn || trx.sn_ref,
        price: price || trx.price,
        message: message || trx.message,
        raw_response: JSON.stringify(data),
        updated_at: db.fn.now(),
      };

      if (finalStatus === "SUCCESS" && asset && !trx.wa_sent_at) {
        const msg = await generateTRXMessage("ORBIT", asset, trx);
        const waSent = await sendWAMessage(asset.operator_wa, msg);
        if (waSent) {
          updateData.wa_sent_at = db.fn.now();
        }
      }

      await db("trx_orbit").where("ref_id", ref_id).update(updateData);

      // Update asset status
      if (asset) {
        await db("assets_orbit").where({ id: trx.asset_id }).update({
          last_trx_status: finalStatus,
          last_trx_at: db.fn.now()
        });
      }
    } else if (normalizedRefId.startsWith("EMN")) {
      // Logic for E-Money
      const trx = await db("trx_emoney").where("ref_id", ref_id).first();
      if (!trx) return NextResponse.json({ message: "TRX not found" });

      if (trx.status === "SUCCESS") {
        return NextResponse.json({ message: "Already processed" }, { status: 200 });
      }

      let finalStatus = "PENDING";
      if (rc === '00' || statusLower === "success" || statusLower === "sukses" || statusLower === "berhasil") {
        finalStatus = "SUCCESS";
      } else if (rc === '03' || statusLower === "pending" || statusLower === "proses") {
        finalStatus = "PENDING";
      } else if (rc || statusLower === "fail" || statusLower === "gagal" || statusLower === "batal") {
        finalStatus = "FAILED";
      }

      await db("trx_emoney").where("ref_id", ref_id).update({
        status: finalStatus,
        sn: sn || trx.sn,
        price: price || trx.price,
        message: message || trx.message,
        raw_response: JSON.stringify(data),
        updated_at: db.fn.now(),
      });
    } else if (normalizedRefId.startsWith("TOP") || normalizedRefId.startsWith("INQ")) {
      // Logic for Generic Topup (topup_transactions)
      const tx = await db("topup_transactions").where("reference", ref_id).first();
      if (!tx) return NextResponse.json({ message: "Topup TRX not found" });

      if (tx.status === "SUCCESS") {
        return NextResponse.json({ message: "Already processed" }, { status: 200 });
      }

      let finalStatus = "PENDING";
      if (rc === '00' || statusLower === "success" || statusLower === "sukses" || statusLower === "berhasil") {
        finalStatus = "SUCCESS";
      } else if (rc === '03' || statusLower === "pending" || statusLower === "proses") {
        finalStatus = "PENDING";
      } else if (rc || statusLower === "fail" || statusLower === "gagal" || statusLower === "batal") {
        finalStatus = "FAILED";
      }

      let token = null;
      if (sn) {
        const match = sn.match(/\b(\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})\b/);
        if (match) token = match[1];
      }

      await db.transaction(async (trxDb) => {
        await trxDb("topup_transactions")
          .where({ reference: ref_id })
          .update({
            status: finalStatus,
            supplier_reference: sn || tx.supplier_reference,
            serial_number: sn || tx.serial_number,
            token: token || tx.token,
            supplier_message: message || `Status: ${finalStatus}`,
            raw_response: JSON.stringify(data),
            completed_at: finalStatus !== "PENDING" ? db.fn.now() : null,
            updated_at: db.fn.now(),
          });

        await trxDb("topup_transaction_events").insert({
          transaction_reference: ref_id,
          event_type: "WEBHOOK_STATUS_UPDATE",
          old_status: tx.status,
          new_status: finalStatus,
          actor: "DIGIFLAZZ_WEBHOOK",
          payload_redacted: JSON.stringify({ rc, message, sn }),
        });
      });
    } else if (normalizedRefId.startsWith("REC")) {
      // Logic for Recurring Services (NO WAHA)
      const trx = await db("trx_recurring").where("ref_id", ref_id).first();
      if (!trx) return NextResponse.json({ message: "TRX not found" });

      if (trx.status === "SUCCESS") {
        return NextResponse.json({ message: "Already processed" }, { status: 200 });
      }

      const finalStatus = parseDigiflazzStatus({ rc, status });

      await db("trx_recurring").where("ref_id", ref_id).update({
        status: finalStatus,
        sn_ref: sn || trx.sn_ref,
        price: price || trx.price,
        message: message || trx.message,
        raw_response: JSON.stringify(data),
        updated_at: db.fn.now(),
      });

      await db("recurring_targets").where({ id: trx.target_id }).update({
        last_trx_status: finalStatus,
        last_trx_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
    }

    return NextResponse.json({ message: "Webhook processed" });
  } catch (error) {
    console.error("[Webhook] Error processing request:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
