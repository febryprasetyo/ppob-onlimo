import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  computeMonthlyStatus,
  isValidBillingDay,
  isValidCustomerNo,
  isValidSku,
  normalizePhoneNumber,
  roundUpToThousand,
} from "@/lib/recurring-helper";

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
    const groupIdParam = searchParams.get("group_id");
    const includeInactive =
      searchParams.get("include_inactive") === "1" ||
      searchParams.get("include_inactive") === "true";

    let groupId: number | null = null;
    if (groupIdParam !== null && groupIdParam !== "" && groupIdParam !== "all") {
      if (!/^\d+$/.test(groupIdParam)) {
        return NextResponse.json({ error: "Parameter group_id tidak valid" }, { status: 400 });
      }
      groupId = Number(groupIdParam);
      if (!Number.isSafeInteger(groupId) || groupId <= 0) {
        return NextResponse.json({ error: "Parameter group_id tidak valid" }, { status: 400 });
      }
    }

    let query = db("recurring_targets")
      .join("recurring_groups", "recurring_targets.group_id", "recurring_groups.id")
      .leftJoin(
        "digiflazz_products",
        "recurring_targets.default_sku",
        "digiflazz_products.buyer_sku_code"
      )
      .select(
        "recurring_targets.*",
        "recurring_groups.name as group_name",
        "recurring_groups.code as group_code",
        "recurring_groups.default_billing_day as group_default_billing_day",
        "digiflazz_products.product_name as product_name",
        "digiflazz_products.category as product_category",
        "digiflazz_products.price as catalog_price",
        "digiflazz_products.buyer_product_status as buyer_product_status",
        "digiflazz_products.seller_product_status as seller_product_status"
      )
      .orderBy("recurring_targets.nama_lokasi", "asc")
      .orderBy("recurring_targets.id", "asc");

    if (!includeInactive) {
      query = query.where("recurring_targets.is_active", true);
    }
    if (groupId !== null) {
      query = query.where("recurring_targets.group_id", groupId);
    }

    const rows = await query;
    const now = new Date();

    const data = rows.map((row) => {
      const billingDayInput = row.billing_day ?? row.group_default_billing_day ?? null;
      const { monthly_status, due_state, effective_billing_day } = computeMonthlyStatus(
        row.last_trx_status,
        row.last_trx_at,
        billingDayInput,
        now
      );

      const catalogPrice =
        row.catalog_price !== null && row.catalog_price !== undefined
          ? Number(row.catalog_price)
          : 0;
      const roundedPrice = roundUpToThousand(catalogPrice);
      const productActive = Boolean(row.buyer_product_status && row.seller_product_status);

      return {
        id: row.id,
        group_id: row.group_id,
        group_name: row.group_name,
        group_code: row.group_code,
        nama_lokasi: row.nama_lokasi,
        customer_no: row.customer_no,
        default_sku: row.default_sku,
        billing_day: row.billing_day,
        effective_billing_day,
        pic_name: row.pic_name,
        pic_wa: row.pic_wa,
        keterangan: row.keterangan,
        is_active: row.is_active,
        last_trx_status: row.last_trx_status,
        last_trx_at: row.last_trx_at,
        created_at: row.created_at,
        updated_at: row.updated_at,
        monthly_status,
        due_state,
        catalog_price: catalogPrice,
        rounded_price: roundedPrice,
        product_name: row.product_name ?? null,
        product_category: row.product_category ?? null,
        product_active: productActive,
      };
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[GET /api/recurring/targets] Error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar target layanan berkala" }, { status: 500 });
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
    const groupId = Number(body.group_id);
    if (!Number.isInteger(groupId) || groupId <= 0) {
      return NextResponse.json({ error: "ID grup tidak valid" }, { status: 400 });
    }

    const group = await db("recurring_groups").where({ id: groupId }).first();
    if (!group) {
      return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 400 });
    }
    if (!group.is_active) {
      return NextResponse.json({ error: "Grup dalam status nonaktif" }, { status: 400 });
    }

    const namaLokasi = typeof body.nama_lokasi === "string" ? body.nama_lokasi.trim() : "";
    if (!namaLokasi || namaLokasi.length > 160) {
      return NextResponse.json({ error: "Nama lokasi wajib diisi (maksimal 160 karakter)" }, { status: 400 });
    }

    if (typeof body.customer_no !== "string" || !/^[\d\s+-]+$/.test(body.customer_no.trim())) {
      return NextResponse.json({ error: "Nomor tujuan hanya boleh berisi angka" }, { status: 400 });
    }
    const normalizedCustomerNo = normalizePhoneNumber(body.customer_no);
    if (!isValidCustomerNo(normalizedCustomerNo)) {
      return NextResponse.json({ error: "Nomor tujuan harus terdiri dari 8-20 digit" }, { status: 400 });
    }

    const sku =
      body.default_sku !== undefined && body.default_sku !== null && body.default_sku !== ""
        ? String(body.default_sku).trim()
        : group.default_sku || "telkom5gb";

    if (!isValidSku(sku)) {
      return NextResponse.json({ error: "Format SKU tidak valid" }, { status: 400 });
    }

    const product = await db("digiflazz_products")
      .where("buyer_sku_code", sku)
      .where("buyer_product_status", true)
      .where("seller_product_status", true)
      .first();
    if (!product) {
      return NextResponse.json({ error: "SKU produk tidak ditemukan atau sedang nonaktif" }, { status: 400 });
    }

    let billingDay: number | null = null;
    if (body.billing_day !== undefined && body.billing_day !== null && body.billing_day !== "") {
      if (!isValidBillingDay(body.billing_day)) {
        return NextResponse.json({ error: "Tanggal jatuh tempo harus berupa angka 1-31" }, { status: 400 });
      }
      billingDay = body.billing_day as number;
    }

    let picName: string | null = null;
    if (body.pic_name !== undefined && body.pic_name !== null && body.pic_name !== "") {
      if (typeof body.pic_name !== "string" || body.pic_name.trim().length > 120) {
        return NextResponse.json({ error: "Nama PIC maksimal 120 karakter" }, { status: 400 });
      }
      picName = body.pic_name.trim();
    }

    let picWa: string | null = null;
    if (body.pic_wa !== undefined && body.pic_wa !== null && body.pic_wa !== "") {
      if (typeof body.pic_wa !== "string" || body.pic_wa.trim().length > 40) {
        return NextResponse.json({ error: "Nomor WA PIC maksimal 40 karakter" }, { status: 400 });
      }
      picWa = body.pic_wa.trim();
    }

    let keterangan: string | null = null;
    if (body.keterangan !== undefined && body.keterangan !== null && body.keterangan !== "") {
      if (typeof body.keterangan !== "string" || body.keterangan.trim().length > 1000) {
        return NextResponse.json({ error: "Keterangan maksimal 1000 karakter" }, { status: 400 });
      }
      keterangan = body.keterangan.trim();
    }

    let isActive = true;
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== "boolean") {
        return NextResponse.json({ error: "Field is_active harus berupa boolean" }, { status: 400 });
      }
      isActive = body.is_active;
    }

    const [created] = await db("recurring_targets")
      .insert({
        group_id: groupId,
        nama_lokasi: namaLokasi,
        customer_no: normalizedCustomerNo,
        default_sku: sku,
        billing_day: billingDay,
        pic_name: picName,
        pic_wa: picWa,
        keterangan,
        is_active: isActive,
      })
      .returning("*");

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/recurring/targets] Error:", error);
    return NextResponse.json({ error: "Gagal menambahkan target layanan berkala" }, { status: 500 });
  }
}
