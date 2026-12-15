"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

interface Stats {
  digiflazz_balance: number;
  unbilled_total: number;
  monthly_spending: number;
  month_name: string;
}

const rupiah = (n: number) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

/** Hero saldo card (spans 2 columns) + LHK card, fed by /api/dashboard/stats. */
export function BalanceCards({ middle }: { middle: React.ReactNode }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard/stats")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStats(data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <section className="glass-strong relative overflow-hidden rounded-3xl p-6 md:col-span-2 flex flex-wrap items-center gap-5">
        <div className="flex min-w-[220px] flex-1 flex-col gap-2.5">
          <span className="text-[13px] text-[#94a3c8]">Sisa Saldo Digiflazz</span>
          {loading ? (
            <Skeleton className="h-11 w-64" />
          ) : (
            <span className="font-display tabular text-[34px] sm:text-[40px] font-semibold leading-tight tracking-[-1px]">
              {stats ? rupiah(stats.digiflazz_balance) : "—"}
            </span>
          )}
          <span className="text-[13px] text-[#67e8f9]">Saldo deposit aktif di gateway</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Link href="/finance" className="rounded-xl border border-[#2a3870] px-3 py-2 text-[13px] hover:bg-white/5">
              Ajukan Deposit
            </Link>
            <Link href="/history" className="rounded-xl border border-[#2a3870] px-3 py-2 text-[13px] hover:bg-white/5">
              Lihat Riwayat
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="orb hidden h-[170px] w-[170px] shrink-0 sm:block" />
      </section>

      {middle}

      <section className="glass flex flex-col gap-2 rounded-3xl p-5">
        <span className="text-[13px] text-[#94a3c8]">Belum Ditagihkan (LHK)</span>
        {loading ? (
          <Skeleton className="h-9 w-40" />
        ) : (
          <span className="font-display tabular text-[28px] font-semibold">{stats ? rupiah(stats.unbilled_total) : "—"}</span>
        )}
        <svg viewBox="0 0 200 70" preserveAspectRatio="none" className="h-[70px] w-full" aria-hidden="true">
          <path d="M0 55 C30 50 45 20 75 30 S120 60 150 35 S185 15 200 20" fill="none" stroke="#a78bfa" strokeWidth="8" opacity=".15" />
          <path d="M0 55 C30 50 45 20 75 30 S120 60 150 35 S185 15 200 20" fill="none" stroke="#a78bfa" strokeWidth="2.5" />
        </svg>
        <span className="text-xs text-[#94a3c8]">
          {stats ? `Total ${stats.month_name}: ${rupiah(stats.monthly_spending)}` : "Transaksi yang belum diajukan kas"}
        </span>
        <Link href="/finance" className="mt-auto text-[13px] text-[#67e8f9] hover:text-[#a5f3fc]">
          Ajukan kas →
        </Link>
      </section>
    </div>
  );
}
