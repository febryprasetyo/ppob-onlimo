import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getBookYear } from "@/lib/book-year";

export async function GET(req: Request) {
  let session = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawQuery = (searchParams.get("q") || "").trim().slice(0, 100);

  if (rawQuery.length < 2) {
    return NextResponse.json(
      {
        success: true,
        results: { assets: [], transactions: [], topups: [], invoices: [] },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const escaped = rawQuery.replace(/[%_\\]/g, "\\$&");
  const pattern = `%${escaped}%`;

  try {
    const [
      plnAssets,
      orbitAssets,
      recurringTargets,
      plnTrx,
      orbitTrx,
      recurringTrx,
      topups,
      invoices,
    ] = await Promise.all([
      db("assets_pln")
        .select("id", "nama_stasiun", "meter_number", "kabupaten", "detail_lokasi")
        .where((qb) => {
          qb.where("nama_stasiun", "ilike", pattern)
            .orWhere("meter_number", "ilike", pattern)
            .orWhere("kabupaten", "ilike", pattern)
            .orWhere("detail_lokasi", "ilike", pattern);
        })
        .orderBy("nama_stasiun", "asc")
        .limit(6),
      db("assets_orbit")
        .select("id", "nama_stasiun", "phone_number", "kabupaten", "detail_lokasi")
        .where((qb) => {
          qb.where("nama_stasiun", "ilike", pattern)
            .orWhere("phone_number", "ilike", pattern)
            .orWhere("kabupaten", "ilike", pattern)
            .orWhere("detail_lokasi", "ilike", pattern);
        })
        .orderBy("nama_stasiun", "asc")
        .limit(6),
      db("recurring_targets")
        .join("recurring_groups", "recurring_targets.group_id", "recurring_groups.id")
        .select(
          "recurring_targets.id",
          "recurring_targets.nama_lokasi",
          "recurring_targets.customer_no",
          "recurring_targets.default_sku",
          "recurring_groups.name as group_name"
        )
        .where("recurring_targets.is_active", true)
        .andWhere((qb) => {
          qb.where("recurring_targets.nama_lokasi", "ilike", pattern)
            .orWhere("recurring_targets.customer_no", "ilike", pattern)
            .orWhere("recurring_targets.default_sku", "ilike", pattern)
            .orWhere("recurring_groups.name", "ilike", pattern);
        })
        .orderBy("recurring_targets.nama_lokasi", "asc")
        .limit(6),
      db("trx_pln")
        .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
        .select(
          "trx_pln.ref_id",
          "trx_pln.status",
          "trx_pln.price",
          "trx_pln.created_at",
          "assets_pln.nama_stasiun",
          "assets_pln.meter_number"
        )
        .where((qb) => {
          qb.where("trx_pln.ref_id", "ilike", pattern)
            .orWhere("assets_pln.nama_stasiun", "ilike", pattern)
            .orWhere("assets_pln.meter_number", "ilike", pattern);
        })
        .orderBy("trx_pln.created_at", "desc")
        .limit(4),
      db("trx_orbit")
        .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
        .select(
          "trx_orbit.ref_id",
          "trx_orbit.status",
          "trx_orbit.price",
          "trx_orbit.created_at",
          "assets_orbit.nama_stasiun",
          "assets_orbit.phone_number"
        )
        .where((qb) => {
          qb.where("trx_orbit.ref_id", "ilike", pattern)
            .orWhere("assets_orbit.nama_stasiun", "ilike", pattern)
            .orWhere("assets_orbit.phone_number", "ilike", pattern);
        })
        .orderBy("trx_orbit.created_at", "desc")
        .limit(4),
      db("trx_recurring")
        .select(
          "ref_id",
          "status",
          "price",
          "created_at",
          "lokasi_snapshot",
          "group_name_snapshot",
          "customer_no",
          "sku"
        )
        .where((qb) => {
          qb.where("ref_id", "ilike", pattern)
            .orWhere("lokasi_snapshot", "ilike", pattern)
            .orWhere("customer_no", "ilike", pattern)
            .orWhere("sku", "ilike", pattern)
            .orWhere("group_name_snapshot", "ilike", pattern);
        })
        .orderBy("created_at", "desc")
        .limit(4),
      db("topup_transactions")
        .select(
          "reference",
          "category",
          "customer_target",
          "status",
          "final_price_snapshot",
          "created_at"
        )
        .where((qb) => {
          qb.where("reference", "ilike", pattern)
            .orWhere("customer_target", "ilike", pattern)
            .orWhereRaw("CAST(category AS TEXT) ILIKE ?", [pattern]);
        })
        .orderBy("created_at", "desc")
        .limit(4),
      db("invoices")
        .select("id", "invoice_no", "period", "total_amount", "status", "created_at")
        .where("invoice_no", "ilike", pattern)
        .orderBy("created_at", "desc")
        .limit(4),
    ]);

    const assetMap = new Map<
      string,
      { id: string; title: string; subtitle: string; href: string }
    >();

    for (const a of plnAssets) {
      assetMap.set(a.nama_stasiun, {
        id: `asset-${a.nama_stasiun}`,
        title: a.nama_stasiun,
        subtitle: `PLN: ${a.meter_number}${a.kabupaten ? ` • ${a.kabupaten}` : ""}`,
        href: `/assets?q=${encodeURIComponent(a.nama_stasiun)}`,
      });
    }

    for (const o of orbitAssets) {
      const existing = assetMap.get(o.nama_stasiun);
      if (existing) {
        existing.subtitle = `${existing.subtitle} • Orbit: ${o.phone_number}`;
      } else {
        assetMap.set(o.nama_stasiun, {
          id: `asset-${o.nama_stasiun}`,
          title: o.nama_stasiun,
          subtitle: `Orbit: ${o.phone_number}${o.kabupaten ? ` • ${o.kabupaten}` : ""}`,
          href: `/assets?q=${encodeURIComponent(o.nama_stasiun)}`,
        });
      }
    }

    const recurringAssetItems = recurringTargets.map((rt) => ({
      id: `recurring-target-${rt.id}`,
      title: `${rt.nama_lokasi} [Layanan Berkala]`,
      subtitle: `${rt.group_name} • ${rt.customer_no} • ${rt.default_sku}`,
      href: `/recurring?q=${encodeURIComponent(rt.nama_lokasi)}`,
    }));

    const combinedAssets = [
      ...Array.from(assetMap.values()),
      ...recurringAssetItems,
    ].slice(0, 8);

    const transactions = [
      ...plnTrx.map((t) => ({
        id: t.ref_id,
        title: `${t.nama_stasiun} (${t.ref_id})`,
        subtitle: `Token PLN • Rp ${Number(t.price || 0).toLocaleString("id-ID")}`,
        status: t.status,
        href: `/history?tab=pln&year=${getBookYear(t.created_at)}&q=${encodeURIComponent(t.ref_id)}`,
        createdAt: t.created_at,
      })),
      ...orbitTrx.map((t) => ({
        id: t.ref_id,
        title: `${t.nama_stasiun} (${t.ref_id})`,
        subtitle: `Internet Orbit • Rp ${Number(t.price || 0).toLocaleString("id-ID")}`,
        status: t.status,
        href: `/history?tab=orbit&year=${getBookYear(t.created_at)}&q=${encodeURIComponent(t.ref_id)}`,
        createdAt: t.created_at,
      })),
      ...recurringTrx.map((t) => ({
        id: t.ref_id,
        title: `${t.lokasi_snapshot} (${t.ref_id})`,
        subtitle: `Layanan Berkala (${t.group_name_snapshot}) • Rp ${Number(
          t.price || 0
        ).toLocaleString("id-ID")}`,
        status: t.status,
        href: `/history?tab=recurring&year=${getBookYear(t.created_at)}&q=${encodeURIComponent(t.ref_id)}`,
        createdAt: t.created_at,
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 8);

    const mappedTopups = topups.map((t) => ({
      id: t.reference,
      title: t.reference,
      subtitle: `${t.category} • ${t.customer_target} • Rp ${Number(
        t.final_price_snapshot || 0
      ).toLocaleString("id-ID")}`,
      status: t.status,
      href: "/topup",
    }));

    const mappedInvoices = invoices.map((inv) => ({
      id: String(inv.id),
      title: inv.invoice_no,
      subtitle: `${new Date(inv.period).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      })} • Rp ${Number(inv.total_amount || 0).toLocaleString("id-ID")}`,
      status: inv.status,
      href: `/finance/invoice/${inv.id}`,
    }));

    return NextResponse.json(
      {
        success: true,
        results: {
          assets: combinedAssets,
          transactions,
          topups: mappedTopups,
          invoices: mappedInvoices,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat hasil pencarian" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
