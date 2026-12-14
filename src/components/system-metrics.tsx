"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Server,
  MessageSquare,
  Database,
  TrendingUp,
} from "lucide-react";

interface SystemStatus {
  gateways: {
    name: string;
    status: "ONLINE" | "OFFLINE";
    provider: string;
    balance?: number;
    session?: string;
  }[];
  operations: {
    total_stations: number;
    pln_stations: number;
    orbit_stations: number;
  };
  performance: {
    last_24h_success_rate: number;
    pending_transactions: number;
    failed_transactions: number;
    total_transactions_24h: number;
  };
}

export function SystemMetrics() {
  const [data, setData] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch("/api/system/status");
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error("Failed to fetch system status", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-[104px] w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {data.gateways.map((gw, idx) => {
        const isPpob = gw.name.includes("PPOB");
        return (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                {isPpob ? (
                  <Server className="h-4 w-4 text-blue-600" aria-hidden="true" />
                ) : (
                  <MessageSquare className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                )}
                <span>{gw.name}</span>
              </div>
              <StatusBadge status={gw.status} />
            </div>
            <p className="mt-2.5 text-base font-semibold text-slate-900">
              {gw.provider}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {gw.balance !== undefined
                ? "Koneksi API gateway aktif"
                : `Sesi: ${gw.session || "default"}`}
            </p>
          </div>
        );
      })}

      {/* Total Stasiun */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Database className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>Total Stasiun</span>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            Aktif
          </span>
        </div>
        <p className="mt-2.5 text-base font-semibold text-slate-900 tabular-nums">
          {data.operations.total_stations} Unit
        </p>
        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
          {data.operations.pln_stations} PLN • {data.operations.orbit_stations} Orbit
        </p>
      </div>

      {/* Performa 24 Jam */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <TrendingUp className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Performa 24 Jam</span>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {data.performance.total_transactions_24h} trx
          </span>
        </div>
        <p className="mt-2.5 text-base font-semibold text-slate-900 tabular-nums">
          {data.performance.last_24h_success_rate}% Keberhasilan
        </p>
        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
          {data.performance.pending_transactions} pending •{" "}
          {data.performance.failed_transactions} gagal
        </p>
      </div>
    </div>
  );
}
