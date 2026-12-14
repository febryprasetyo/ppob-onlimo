import type { ComponentProps } from "react";
import db from "@/lib/db";
import { StrukClient } from "./struk-client";
import generatedStubsData from "@/data/generated-stubs.json";

export const dynamic = "force-dynamic";

type StrukTrxData = ComponentProps<typeof StrukClient>["dataPln"][number];

export default async function StrukPage() {
  const historyPln: StrukTrxData[] = await db("trx_pln")
    .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
    .select(
      "trx_pln.*",
      "assets_pln.nama_stasiun",
      "assets_pln.meter_number",
      "assets_pln.provinsi",
      "assets_pln.kabupaten",
      "assets_pln.detail_lokasi",
      "assets_pln.keterangan"
    )
    .where("trx_pln.status", "SUCCESS")
    .orderBy("created_at", "desc");

  // Transform KLHK312 on February 2026 to pln200
  const transformedPln: StrukTrxData[] = historyPln.map((trx) => {
    if (trx.nama_stasiun === "KLHK312") {
      const date = new Date(trx.created_at);
      if (date.getFullYear() === 2026 && date.getMonth() === 1) { // February is index 1
        return {
          ...trx,
          sku: "pln200",
          price: 200670,
        };
      }
    }
    return trx;
  });

  // Append generated stub receipts for missing months (in-memory only, NOT in DB)
  const generatedStubs: StrukTrxData[] = (generatedStubsData.pln || []).map((stub) => ({
    ...(stub as unknown as StrukTrxData),
    price: Number(stub.price),
  }));
  const combinedPln: StrukTrxData[] = [...transformedPln, ...generatedStubs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const historyOrbit: StrukTrxData[] = await db("trx_orbit")
    .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
    .select(
      "trx_orbit.*",
      "assets_orbit.nama_stasiun",
      "assets_orbit.phone_number",
      "assets_orbit.provinsi",
      "assets_orbit.kabupaten",
      "assets_orbit.detail_lokasi",
      "assets_orbit.keterangan"
    )
    .where("trx_orbit.status", "SUCCESS")
    .orderBy("created_at", "desc");

  // Deduplicate February 2026 Orbit transactions (only keep 1 successful transaction per stasiun)
  const seenFebOrbitAssets = new Set<number>();
  const deduplicatedOrbit: StrukTrxData[] = historyOrbit.filter((trx) => {
    const date = new Date(trx.created_at);
    if (date.getFullYear() === 2026 && date.getMonth() === 1) { // February is index 1
      if (seenFebOrbitAssets.has(trx.asset_id)) {
        return false;
      }
      seenFebOrbitAssets.add(trx.asset_id);
    }
    return true;
  });

  const generatedOrbitStubs: StrukTrxData[] = (generatedStubsData.orbit || []).map((stub) => ({
    ...(stub as unknown as StrukTrxData),
    price: Number(stub.price),
  }));
  const combinedOrbit: StrukTrxData[] = [...deduplicatedOrbit, ...generatedOrbitStubs].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const assetsPln = await db("assets_pln").select("*").orderBy("nama_stasiun", "asc");
  const assetsOrbit = await db("assets_orbit").select("*").orderBy("nama_stasiun", "asc");

  const [recurringTrxRaw, recurringGroups] = await Promise.all([
    db("trx_recurring")
      .select("*")
      .where("status", "SUCCESS")
      .orderBy("created_at", "desc"),
    db("recurring_groups").select("*").orderBy("name", "asc"),
  ]);

  const dataRecurring = recurringTrxRaw.map((row: Record<string, unknown>) => ({
    ref_id: String(row.ref_id),
    target_id: Number(row.target_id),
    group_id: Number(row.group_id),
    group_name_snapshot: String(row.group_name_snapshot || ""),
    lokasi_snapshot: String(row.lokasi_snapshot || ""),
    customer_no: String(row.customer_no || ""),
    sku: String(row.sku || ""),
    product_name_snapshot: row.product_name_snapshot ? String(row.product_name_snapshot) : null,
    price: Number(row.price || 0),
    status: String(row.status || "SUCCESS"),
    sn_ref: row.sn_ref ? String(row.sn_ref) : null,
    message: row.message ? String(row.message) : null,
    raw_response: row.raw_response ? String(row.raw_response) : null,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  }));

  return (
    <StrukClient
      dataPln={combinedPln}
      dataOrbit={combinedOrbit}
      assetsPln={assetsPln}
      assetsOrbit={assetsOrbit}
      dataRecurring={dataRecurring}
      recurringGroups={recurringGroups}
    />
  );
}
