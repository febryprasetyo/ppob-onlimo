"use client";

import { StatCard } from "@/components/ui/stat-card";
import { CheckCircle2, Clock, AlertCircle, FileText } from "lucide-react";

interface Stats {
  total: number;
  success: number;
  pending: number;
  failed: number;
}

export function HistorySummaryCards({ stats }: { stats: Stats }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="Total Transaksi"
        value={stats.total}
        icon={FileText}
      />
      <StatCard
        title="Berhasil"
        value={stats.success}
        icon={CheckCircle2}
        tone="success"
      />
      <StatCard
        title="Pending"
        value={stats.pending}
        icon={Clock}
        tone="warning"
      />
      <StatCard
        title="Gagal"
        value={stats.failed}
        icon={AlertCircle}
        tone="danger"
      />
    </div>
  );
}
