import db from "@/lib/db";
import { HistoryTabs } from "@/components/history-tabs";
import { PageHeader } from "@/components/layout/page-header";

export const dynamic = "force-dynamic";

interface HistoryPageProps {
  searchParams: Promise<{
    tab?: string;
    q?: string;
  }>;
}

export default async function HistoryPage({ searchParams }: HistoryPageProps) {
  const { tab, q } = await searchParams;
  const currentTab = tab || "pln";

  const historyPln = await db("trx_pln")
    .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
    .select("trx_pln.*", "assets_pln.nama_stasiun", "assets_pln.meter_number")
    .orderBy("created_at", "desc");

  const historyOrbit = await db("trx_orbit")
    .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
    .select("trx_orbit.*", "assets_orbit.nama_stasiun", "assets_orbit.phone_number")
    .orderBy("created_at", "desc");

  const historyEmoney = await db("trx_emoney")
    .select("*")
    .orderBy("created_at", "desc");

  const historyRecurringRaw = await db("trx_recurring")
    .select("*")
    .orderBy("created_at", "desc");

  const historyRecurring = historyRecurringRaw.map((row: Record<string, unknown>) => ({
    ref_id: String(row.ref_id),
    target_id: Number(row.target_id),
    group_id: Number(row.group_id),
    group_name_snapshot: String(row.group_name_snapshot || ""),
    lokasi_snapshot: String(row.lokasi_snapshot || ""),
    customer_no: String(row.customer_no || ""),
    sku: String(row.sku || ""),
    product_name_snapshot: row.product_name_snapshot ? String(row.product_name_snapshot) : null,
    price: Number(row.price || 0),
    status: String(row.status || "PENDING"),
    sn_ref: row.sn_ref ? String(row.sn_ref) : null,
    message: row.message ? String(row.message) : null,
    raw_response: row.raw_response ? String(row.raw_response) : null,
    is_billed: Boolean(row.is_billed),
    executed_by: row.executed_by ? String(row.executed_by) : null,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  }));

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Riwayat Transaksi"
        description="Log transaksi token listrik PLN, paket data Orbit, e-money, dan layanan berkala."
      />

      <HistoryTabs
        defaultTab={currentTab}
        initialSearch={q || ""}
        historyPln={historyPln}
        historyOrbit={historyOrbit}
        historyEmoney={historyEmoney}
        historyRecurring={historyRecurring}
      />
    </div>
  );
}
