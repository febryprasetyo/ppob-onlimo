import db from "@/lib/db";
import { HistoryTabs } from "@/components/history-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { BookYearUrlSelect } from "@/components/book-year-select";
import { bookYearRange, getBookYear, listBookYears, parseBookYear } from "@/lib/book-year";

export const dynamic = "force-dynamic";

interface HistoryPageProps {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    year?: string;
  }>;
}

export default async function HistoryPage({ searchParams }: HistoryPageProps) {
  const { tab, q, year: yearParam } = await searchParams;
  const currentTab = tab || "pln";

  const year = parseBookYear(yearParam) ?? getBookYear();
  const { start, end } = bookYearRange(year);
  const years = await listBookYears();

  const historyPln = await db("trx_pln")
    .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
    .select("trx_pln.*", "assets_pln.nama_stasiun", "assets_pln.meter_number")
    .where("trx_pln.created_at", ">=", start)
    .where("trx_pln.created_at", "<", end)
    .orderBy("created_at", "desc");

  const historyOrbit = await db("trx_orbit")
    .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
    .select("trx_orbit.*", "assets_orbit.nama_stasiun", "assets_orbit.phone_number")
    .where("trx_orbit.created_at", ">=", start)
    .where("trx_orbit.created_at", "<", end)
    .orderBy("created_at", "desc");

  const historyEmoney = await db("trx_emoney")
    .select("*")
    .where("created_at", ">=", start)
    .where("created_at", "<", end)
    .orderBy("created_at", "desc");

  const historyRecurringRaw = await db("trx_recurring")
    .select("*")
    .where("created_at", ">=", start)
    .where("created_at", "<", end)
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
        title="Semua Riwayat"
        description="Log semua transaksi: token PLN & Orbit stasiun, Kasir PPOB, dan paket data berkala."
        actions={<BookYearUrlSelect year={year} years={years} />}
      />

      <HistoryTabs
        key={year}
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
