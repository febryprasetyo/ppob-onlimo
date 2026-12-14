import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isValidBillingDay, isValidSku } from "@/lib/recurring-helper";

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
    return NextResponse.json({ error: "ID grup tidak valid" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid" }, { status: 400 });
  }

  try {
    const existing = await db("recurring_groups").where({ id }).first();
    if (!existing) {
      return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 120) {
        return NextResponse.json({ error: "Nama grup wajib diisi (maksimal 120 karakter)" }, { status: 400 });
      }
      const trimmedName = body.name.trim();
      const duplicate = await db("recurring_groups")
        .where("name", trimmedName)
        .whereNot("id", id)
        .first();
      if (duplicate) {
        return NextResponse.json({ error: "Nama grup sudah digunakan" }, { status: 400 });
      }
      updates.name = trimmedName;
    }

    if (body.code !== undefined) {
      if (body.code === null || body.code === "") {
        updates.code = null;
      } else if (typeof body.code === "string" && body.code.trim().length <= 40) {
        updates.code = body.code.trim();
      } else {
        return NextResponse.json({ error: "Kode grup maksimal 40 karakter" }, { status: 400 });
      }
    }

    if (body.description !== undefined) {
      if (body.description === null || body.description === "") {
        updates.description = null;
      } else if (typeof body.description === "string" && body.description.trim().length <= 1000) {
        updates.description = body.description.trim();
      } else {
        return NextResponse.json({ error: "Deskripsi maksimal 1000 karakter" }, { status: 400 });
      }
    }

    if (body.default_sku !== undefined) {
      if (!isValidSku(body.default_sku)) {
        return NextResponse.json({ error: "Format SKU default tidak valid" }, { status: 400 });
      }
      const sku = String(body.default_sku).trim();
      const skuRow = await db("digiflazz_products").where("buyer_sku_code", sku).first();
      if (!skuRow) {
        return NextResponse.json({ error: "SKU default tidak ditemukan di katalog produk" }, { status: 400 });
      }
      updates.default_sku = sku;
    }

    if (body.default_billing_day !== undefined) {
      if (body.default_billing_day === null || body.default_billing_day === "") {
        updates.default_billing_day = null;
      } else if (isValidBillingDay(body.default_billing_day)) {
        updates.default_billing_day = body.default_billing_day;
      } else {
        return NextResponse.json({ error: "Tanggal tagihan default harus berupa angka 1-31" }, { status: 400 });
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

    const [updated] = await db("recurring_groups")
      .where({ id })
      .update(updates)
      .returning("*");

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("[PATCH /api/recurring/groups/[id]] Error:", error);
    return NextResponse.json({ error: "Gagal memperbarui grup layanan berkala" }, { status: 500 });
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
    return NextResponse.json({ error: "ID grup tidak valid" }, { status: 400 });
  }

  try {
    const existing = await db("recurring_groups").where({ id }).first();
    if (!existing) {
      return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
    }

    const targetCountRow = await db("recurring_targets")
      .where("group_id", id)
      .count("* as cnt")
      .first();
    const trxCountRow = await db("trx_recurring")
      .where("group_id", id)
      .count("* as cnt")
      .first();

    const hasDependencies =
      Number(targetCountRow?.cnt || 0) > 0 || Number(trxCountRow?.cnt || 0) > 0;

    if (hasDependencies) {
      const [deactivated] = await db("recurring_groups")
        .where({ id })
        .update({ is_active: false, updated_at: db.fn.now() })
        .returning("*");

      return NextResponse.json({
        success: true,
        action: "deactivated",
        data: deactivated,
      });
    }

    await db("recurring_groups").where({ id }).del();
    return NextResponse.json({ success: true, action: "deleted" });
  } catch (error) {
    console.error("[DELETE /api/recurring/groups/[id]] Error:", error);
    return NextResponse.json({ error: "Gagal menghapus grup layanan berkala" }, { status: 500 });
  }
}
