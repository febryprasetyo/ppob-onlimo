import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  isValidBillingDay,
  isValidCustomerNo,
  isValidSku,
  normalizePhoneNumber,
} from "@/lib/recurring-helper";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function getSafeSession() {
  try {
    return await getSession();
  } catch {
    return null;
  }
}

function parsePositiveId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSafeSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  // TODO(security): Validate CSRF token & rate limit when app-wide middleware is introduced

  const { id: rawId } = await params;
  const id = parsePositiveId(rawId);
  if (!id) {
    return NextResponse.json({ error: "ID target tidak valid" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid" }, { status: 400 });
  }

  try {
    const existing = await db("recurring_targets").where({ id }).first();
    if (!existing) {
      return NextResponse.json({ error: "Target tidak ditemukan" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};

    if (body.group_id !== undefined) {
      const groupId = Number(body.group_id);
      if (!Number.isInteger(groupId) || groupId <= 0) {
        return NextResponse.json({ error: "ID grup tidak valid" }, { status: 400 });
      }
      const group = await db("recurring_groups").where({ id: groupId }).first();
      if (!group) {
        return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 400 });
      }
      updates.group_id = groupId;
    }

    if (body.nama_lokasi !== undefined) {
      if (
        typeof body.nama_lokasi !== "string" ||
        !body.nama_lokasi.trim() ||
        body.nama_lokasi.trim().length > 160
      ) {
        return NextResponse.json({ error: "Nama lokasi wajib diisi (maksimal 160 karakter)" }, { status: 400 });
      }
      updates.nama_lokasi = body.nama_lokasi.trim();
    }

    if (body.customer_no !== undefined) {
      if (typeof body.customer_no !== "string" || !/^[\d\s+-]+$/.test(body.customer_no.trim())) {
        return NextResponse.json({ error: "Nomor tujuan hanya boleh berisi angka" }, { status: 400 });
      }
      const normalized = normalizePhoneNumber(body.customer_no);
      if (!isValidCustomerNo(normalized)) {
        return NextResponse.json({ error: "Nomor tujuan harus terdiri dari 8-20 digit" }, { status: 400 });
      }
      updates.customer_no = normalized;
    }

    if (body.default_sku !== undefined) {
      if (!isValidSku(body.default_sku)) {
        return NextResponse.json({ error: "Format SKU tidak valid" }, { status: 400 });
      }
      const sku = String(body.default_sku).trim();
      const product = await db("digiflazz_products")
        .where("buyer_sku_code", sku)
        .where("buyer_product_status", true)
        .where("seller_product_status", true)
        .first();
      if (!product) {
        return NextResponse.json({ error: "SKU produk tidak ditemukan atau sedang nonaktif" }, { status: 400 });
      }
      updates.default_sku = sku;
    }

    if (body.billing_day !== undefined) {
      if (body.billing_day === null || body.billing_day === "") {
        updates.billing_day = null;
      } else if (isValidBillingDay(body.billing_day)) {
        updates.billing_day = body.billing_day;
      } else {
        return NextResponse.json({ error: "Tanggal jatuh tempo harus berupa angka 1-31" }, { status: 400 });
      }
    }

    if (body.pic_name !== undefined) {
      if (body.pic_name === null || body.pic_name === "") {
        updates.pic_name = null;
      } else if (typeof body.pic_name === "string" && body.pic_name.trim().length <= 120) {
        updates.pic_name = body.pic_name.trim();
      } else {
        return NextResponse.json({ error: "Nama PIC maksimal 120 karakter" }, { status: 400 });
      }
    }

    if (body.pic_wa !== undefined) {
      if (body.pic_wa === null || body.pic_wa === "") {
        updates.pic_wa = null;
      } else if (typeof body.pic_wa === "string" && body.pic_wa.trim().length <= 40) {
        updates.pic_wa = body.pic_wa.trim();
      } else {
        return NextResponse.json({ error: "Nomor WA PIC maksimal 40 karakter" }, { status: 400 });
      }
    }

    if (body.keterangan !== undefined) {
      if (body.keterangan === null || body.keterangan === "") {
        updates.keterangan = null;
      } else if (typeof body.keterangan === "string" && body.keterangan.trim().length <= 1000) {
        updates.keterangan = body.keterangan.trim();
      } else {
        return NextResponse.json({ error: "Keterangan maksimal 1000 karakter" }, { status: 400 });
      }
    }

    if (body.is_active !== undefined) {
      if (typeof body.is_active !== "boolean") {
        return NextResponse.json({ error: "Field is_active harus berupa boolean" }, { status: 400 });
      }
      updates.is_active = body.is_active;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Tidak ada field yang diperbarui" }, { status: 400 });
    }

    updates.updated_at = db.fn.now();

    const [updated] = await db("recurring_targets")
      .where({ id })
      .update(updates)
      .returning("*");

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("[PATCH /api/recurring/targets/[id]] Error:", error);
    return NextResponse.json({ error: "Gagal memperbarui target layanan berkala" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSafeSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  // TODO(security): Validate CSRF token & rate limit when app-wide middleware is introduced

  const { id: rawId } = await params;
  const id = parsePositiveId(rawId);
  if (!id) {
    return NextResponse.json({ error: "ID target tidak valid" }, { status: 400 });
  }

  try {
    const existing = await db("recurring_targets").where({ id }).first();
    if (!existing) {
      return NextResponse.json({ error: "Target tidak ditemukan" }, { status: 404 });
    }

    const trxCountRow = await db("trx_recurring")
      .where("target_id", id)
      .count("* as cnt")
      .first();

    const hasTransactions = Number(trxCountRow?.cnt || 0) > 0;

    if (hasTransactions) {
      const [deactivated] = await db("recurring_targets")
        .where({ id })
        .update({ is_active: false, updated_at: db.fn.now() })
        .returning("*");

      return NextResponse.json({
        success: true,
        action: "deactivated",
        data: deactivated,
      });
    }

    await db("recurring_targets").where({ id }).del();
    return NextResponse.json({ success: true, action: "deleted" });
  } catch (error) {
    console.error("[DELETE /api/recurring/targets/[id]] Error:", error);
    return NextResponse.json({ error: "Gagal menghapus target layanan berkala" }, { status: 500 });
  }
}
