import db from "@/lib/db";
import { DashboardStats } from "@/components/dashboard-stats";
import { DashboardTabs } from "@/components/dashboard-tabs";
import { SystemMetrics } from "@/components/system-metrics";
import { PageHeader } from "@/components/layout/page-header";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{
    tab?: string;
  }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { tab } = await searchParams;
  const currentTab = tab || "pln";
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const processAssets = (assets: any[]) => {
    return assets.map((asset) => {
      const lastTrxAt = asset.last_trx_at ? new Date(asset.last_trx_at) : null;
      const isDifferentMonth =
        lastTrxAt &&
        (lastTrxAt.getMonth() !== currentMonth ||
          lastTrxAt.getFullYear() !== currentYear);

      return {
        ...asset,
        last_trx_status: isDifferentMonth ? null : asset.last_trx_status,
      };
    });
  };

  const assetsPlnRaw = await db("assets_pln")
    .select("*")
    .orderBy("nama_stasiun", "asc");
  const assetsOrbitRaw = await db("assets_orbit")
    .select("*")
    .orderBy("nama_stasiun", "asc");

  const assetsPln = processAssets(assetsPlnRaw);
  const assetsOrbit = processAssets(assetsOrbitRaw);

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Dashboard Operasional"
        description="Ringkasan saldo deposit, kesehatan gateway, dan eksekusi transaksi stasiun."
      />

      <DashboardStats />

      <SystemMetrics />

      <DashboardTabs
        defaultTab={currentTab}
        assetsPln={assetsPln}
        assetsOrbit={assetsOrbit}
      />
    </div>
  );
}
