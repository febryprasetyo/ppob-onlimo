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

export async function GET(req: Request) {
  const session = await getSafeSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("active_only") === "1";

    let groupsQuery = db("recurring_groups").select("*").orderBy("id", "asc");
    if (activeOnly) {
      groupsQuery = groupsQuery.where("is_active", true);
    }
    const groups = await groupsQuery;

    const targetCounts = await db("recurring_targets")
      .where("is_active", true)
      .groupBy("group_id")
      .select("group_id")
      .count("* as cnt");

    const targetCountMap = new Map<number, number>();
    for (const row of targetCounts) {
      targetCountMap.set(Number(row.group_id), Number(row.cnt || 0));
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);

    const paidCounts = await db("trx_recurring")
      .where("status", "SUCCESS")
      .where("created_at", ">=", startOfMonth)
      .where("created_at", "<", startOfNextMonth)
      .groupBy("group_id")
      .select("group_id")
      .countDistinct("target_id as cnt");

    const paidCountMap = new Map<number, number>();
    for (const row of paidCounts) {
      paidCountMap.set(Number(row.group_id), Number(row.cnt || 0));
    }

    const data = groups.map((g) => ({
      ...g,
      active_target_count: targetCountMap.get(Number(g.id)) || 0,
      paid_this_month_count: paidCountMap.get(Number(g.id)) || 0,
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[GET /api/recurring/groups] Error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar grup layanan berkala" }, { status: 500 });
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
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    if (!rawName || rawName.length > 120) {
      return NextResponse.json({ error: "Nama grup wajib diisi (maksimal 120 karakter)" }, { status: 400 });
    }

    let code: string | null = null;
    if (body.code !== undefined && body.code !== null && body.code !== "") {
      if (typeof body.code !== "string" || body.code.trim().length > 40) {
        return NextResponse.json({ error: "Kode grup maksimal 40 karakter" }, { status: 400 });
      }
      code = body.code.trim();
    }

    let description: string | null = null;
    if (body.description !== undefined && body.description !== null && body.description !== "") {
      if (typeof body.description !== "string" || body.description.trim().length > 1000) {
        return NextResponse.json({ error: "Deskripsi maksimal 1000 karakter" }, { status: 400 });
      }
      description = body.description.trim();
    }

    const defaultSku =
      body.default_sku !== undefined && body.default_sku !== null && body.default_sku !== ""
        ? String(body.default_sku).trim()
        : "telkom5gb";

    if (!isValidSku(defaultSku)) {
      return NextResponse.json({ error: "Format SKU default tidak valid" }, { status: 400 });
    }

    const skuRow = await db("digiflazz_products")
      .where("buyer_sku_code", defaultSku)
      .first();
    if (!skuRow) {
      return NextResponse.json({ error: "SKU default tidak ditemukan di katalog produk" }, { status: 400 });
    }

    let defaultBillingDay: number | null = null;
    if (
      body.default_billing_day !== undefined &&
      body.default_billing_day !== null &&
      body.default_billing_day !== ""
    ) {
      if (!isValidBillingDay(body.default_billing_day)) {
        return NextResponse.json({ error: "Tanggal tagihan default harus berupa angka 1-31" }, { status: 400 });
      }
      defaultBillingDay = body.default_billing_day as number;
    }

    let isActive = true;
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== "boolean") {
        return NextResponse.json({ error: "Field is_active harus berupa boolean" }, { status: 400 });
      }
      isActive = body.is_active;
    }

    const duplicate = await db("recurring_groups").where("name", rawName).first();
    if (duplicate) {
      return NextResponse.json({ error: "Nama grup sudah digunakan" }, { status: 400 });
    }

    const [created] = await db("recurring_groups")
      .insert({
        name: rawName,
        code,
        description,
        default_sku: defaultSku,
        default_billing_day: defaultBillingDay,
        is_active: isActive,
      })
      .returning("*");

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/recurring/groups] Error:", error);
    return NextResponse.json({ error: "Gagal membuat grup layanan berkala" }, { status: 500 });
  }
}
