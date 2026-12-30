"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { Wallet, FileText, BarChart3 } from "lucide-react";

interface Stats {
  digiflazz_balance: number;
  unbilled_total: number;
  monthly_spending: number;
  monthly_spending_onlimo?: number;
  monthly_spending_recurring?: number;
  month_name: string;
}

export function DashboardStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard/stats")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load stats");
        return res.json();
      })
      .then((data) => {
        setStats(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[112px] w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard
        title="Sisa Saldo Digiflazz"
        value={`Rp ${Number(stats.digiflazz_balance || 0).toLocaleString("id-ID")}`}
        subtitle="Saldo deposit aktif di gateway"
        icon={Wallet}
        tone="primary"
      />
      <StatCard
        title="Belum Ditagihkan (LHK)"
        value={`Rp ${Number(stats.unbilled_total || 0).toLocaleString("id-ID")}`}
        subtitle="Total transaksi yang belum diajukan kas"
        icon={FileText}
      />
      <StatCard
        title={`Total Transaksi ${stats.month_name}`}
        value={`Rp ${Number(stats.monthly_spending || 0).toLocaleString("id-ID")}`}
        subtitle={`Onlimo Rp ${Number(stats.monthly_spending_onlimo || 0).toLocaleString("id-ID")} • Internet CCTV Rp ${Number(stats.monthly_spending_recurring || 0).toLocaleString("id-ID")}`}
        icon={BarChart3}
      />
    </div>
  );
}
