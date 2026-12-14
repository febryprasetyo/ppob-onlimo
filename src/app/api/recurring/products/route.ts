import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { roundUpToThousand } from "@/lib/recurring-helper";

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
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();

    if (search.length > 100 || category.length > 60) {
      return NextResponse.json({ error: "Parameter pencarian terlalu panjang" }, { status: 400 });
    }

    let query = db("digiflazz_products")
      .where("buyer_product_status", true)
      .where("seller_product_status", true)
      .select(
        "buyer_sku_code",
        "product_name",
        "category",
        "brand",
        "type",
        "seller_name",
        "price",
        "buyer_product_status",
        "seller_product_status",
        "unlimited_stock",
        "stock",
        "multi",
        "desc"
      );

    if (category && category.toLowerCase() !== "all") {
      query = query.whereRaw("LOWER(category) = LOWER(?)", [category]);
    }

    if (search) {
      const pattern = `%${search}%`;
      query = query.where((qb) => {
        qb.where("buyer_sku_code", "ilike", pattern)
          .orWhere("product_name", "ilike", pattern)
          .orWhere("brand", "ilike", pattern)
          .orWhere("category", "ilike", pattern);
      });
    }

    query = query.orderByRaw(
      "CASE WHEN buyer_sku_code = ? THEN 0 WHEN buyer_sku_code = ? THEN 1 ELSE 2 END ASC, product_name ASC",
      ["telkom5gb", "TD305"]
    );

    const rows = await query;

    const data = rows.map((p) => ({
      ...p,
      price: Number(p.price || 0),
      rounded_price: roundUpToThousand(Number(p.price || 0)),
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[GET /api/recurring/products] Error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar produk Digiflazz" }, { status: 500 });
  }
}
