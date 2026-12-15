import db from "@/lib/db";
import { PageHeader } from "@/components/layout/page-header";
import { SystemMetrics } from "@/components/system-metrics";
import { BalanceCards } from "@/components/dashboard/balance-cards";
import { StationProgressCard } from "@/components/dashboard/station-progress-card";
import { RecentStationTrx, type StationTrxRow } from "@/components/dashboard/recent-station-trx";
import { RecurringDueCard, type RecurringDueItem } from "@/components/dashboard/recurring-due-card";
import { computeMonthlyStatus } from "@/lib/recurring-helper";

export const dynamic = "force-dynamic";

function doneThisMonth(assets: Array<{ last_trx_status: string | null; last_trx_at: string | Date | null }>, now: Date) {
  return assets.filter((a) => {
    if (!a.last_trx_at || String(a.last_trx_status).toUpperCase() !== "SUCCESS") return false;
    const d = new Date(a.last_trx_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
}

export default async function DashboardPage() {
  const now = new Date();

  const [assetsPln, assetsOrbit, trxPln, trxOrbit, targets] = await Promise.all([
    db("assets_pln").select("last_trx_status", "last_trx_at"),
    db("assets_orbit").select("last_trx_status", "last_trx_at"),
    db("trx_pln")
      .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
      .select("trx_pln.ref_id", "trx_pln.created_at", "trx_pln.sku", "trx_pln.price", "trx_pln.status", "assets_pln.nama_stasiun")
      .orderBy("trx_pln.created_at", "desc")
      .limit(10),
    db("trx_orbit")
      .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
      .select("trx_orbit.ref_id", "trx_orbit.created_at", "trx_orbit.sku", "trx_orbit.price", "trx_orbit.status", "assets_orbit.nama_stasiun")
      .orderBy("trx_orbit.created_at", "desc")
      .limit(10),
    db("recurring_targets")
      .where("is_active", true)
      .select("id", "nama_lokasi", "default_sku", "billing_day", "last_trx_status", "last_trx_at"),
  ]);

  const stationTotal = Math.max(assetsPln.length, assetsOrbit.length);

  const rows: StationTrxRow[] = [
    ...trxPln.map((r) => ({ ...r, type: "PLN" as const })),
    ...trxOrbit.map((r) => ({ ...r, type: "ORBIT" as const })),
  ]
    .map((r) => ({
      ref_id: String(r.ref_id),
      created_at: new Date(r.created_at).toISOString(),
      nama_stasiun: String(r.nama_stasiun),
      type: r.type,
      sku: String(r.sku),
      price: Number(r.price),
      status: String(r.status ?? ""),
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10);

  const withState = targets.map((t) => ({ t, s: computeMonthlyStatus(t.last_trx_status, t.last_trx_at, t.billing_day, now) }));
  const filled = withState.filter((x) => x.s.due_state === "PAID_THIS_MONTH").length;
  const order = { OVERDUE: 0, DUE_SOON: 1, ON_TRACK: 2, NO_SCHEDULE: 3, PAID_THIS_MONTH: 4 } as const;
  const label = (s: (typeof withState)[number]["s"]) =>
    s.due_state === "OVERDUE"
      ? `lewat tgl ${s.effective_billing_day}`
      : s.due_state === "DUE_SOON" || s.due_state === "ON_TRACK"
        ? `jatuh tempo tgl ${s.effective_billing_day}`
        : "tanpa jadwal";
  const dueItems: RecurringDueItem[] = withState
    .filter((x) => x.s.due_state !== "PAID_THIS_MONTH")
    .sort((a, b) => order[a.s.due_state] - order[b.s.due_state] || (a.s.effective_billing_day ?? 99) - (b.s.effective_billing_day ?? 99))
    .slice(0, 3)
    .map(({ t, s }) => ({ id: Number(t.id), name: String(t.nama_lokasi), sku: t.default_sku ?? null, dueLabel: label(s) }));

  return (
    <div className="space-y-5 pb-8">
      <PageHeader
        eyebrow={now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        title="Pusat Kendali Transaksi"
        description="Ringkasan saldo, isi bulanan 19 stasiun ONLIMO, dan paket data berkala."
      />

      <BalanceCards
        middle={
          <StationProgressCard
            plnDone={doneThisMonth(assetsPln, now)}
            orbitDone={doneThisMonth(assetsOrbit, now)}
            total={stationTotal}
          />
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <RecentStationTrx rows={rows} />
        <RecurringDueCard filled={filled} due={withState.length - filled} items={dueItems} />
      </div>

      <SystemMetrics />
    </div>
  );
}
