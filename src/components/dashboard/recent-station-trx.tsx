"use client";

import { useState } from "react";
import Link from "next/link";

export interface StationTrxRow {
  ref_id: string;
  created_at: string;
  nama_stasiun: string;
  type: "PLN" | "ORBIT";
  sku: string;
  price: number;
  status: string;
}

type Filter = "ALL" | "PLN" | "ORBIT";

const STATUS: Record<string, { label: string; cls: string }> = {
  SUCCESS: { label: "Sukses", cls: "bg-[rgba(34,211,238,.15)] text-[#67e8f9]" },
  PENDING: { label: "Pending", cls: "bg-[rgba(167,139,250,.18)] text-[#c4b5fd]" },
  FAILED: { label: "Gagal", cls: "bg-[rgba(248,113,113,.15)] text-[#fca5a5]" },
};

/** Latest transactions of the ONLIMO stations only (PLN + Orbit). */
export function RecentStationTrx({ rows }: { rows: StationTrxRow[] }) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const shown = rows.filter((r) => filter === "ALL" || r.type === filter);
  const tabs: Array<[Filter, string]> = [
    ["ALL", "Semua"],
    ["PLN", "PLN"],
    ["ORBIT", "Orbit"],
  ];

  return (
    <section className="glass flex min-w-0 flex-col gap-3.5 rounded-3xl p-5 xl:col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-lg font-semibold">Transaksi Terbaru Stasiun</h2>
          <p className="text-xs text-[#94a3c8]">Hanya stasiun ONLIMO · PLN &amp; Orbit</p>
        </div>
        <div role="tablist" aria-label="Filter jenis" className="flex rounded-xl border border-[#24305a] bg-[rgba(7,11,26,.6)] p-[3px]">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-[9px] px-3 py-1.5 text-[13px] font-medium ${filter === key ? "bg-[#1b2547] text-[#e6eaf5]" : "text-[#94a3c8] hover:text-[#e6eaf5]"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr className="text-left text-xs text-[#94a3c8]">
              <th scope="col" className="border-b border-[#24305a] px-3 py-2.5 font-medium">Waktu</th>
              <th scope="col" className="border-b border-[#24305a] px-3 py-2.5 font-medium">Stasiun</th>
              <th scope="col" className="border-b border-[#24305a] px-3 py-2.5 font-medium">Jenis</th>
              <th scope="col" className="border-b border-[#24305a] px-3 py-2.5 font-medium">Produk</th>
              <th scope="col" className="border-b border-[#24305a] px-3 py-2.5 text-right font-medium">Nominal</th>
              <th scope="col" className="border-b border-[#24305a] px-3 py-2.5 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-[#94a3c8]">Belum ada transaksi.</td>
              </tr>
            )}
            {shown.map((r) => {
              const st = STATUS[r.status?.toUpperCase()] ?? { label: r.status, cls: "bg-[#1b2547] text-[#b8c2de]" };
              const d = new Date(r.created_at);
              return (
                <tr key={`${r.type}-${r.ref_id}`} className="[&>td]:border-b [&>td]:border-[#1b2547] last:[&>td]:border-0">
                  <td className="px-3 py-3 text-[#94a3c8] tabular">
                    {d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}{" "}
                    {d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="px-3 py-3">{r.nama_stasiun}</td>
                  <td className="px-3 py-3 text-xs">
                    <span className={r.type === "PLN" ? "text-[#67e8f9]" : "text-[#c4b5fd]"}>● {r.type === "PLN" ? "PLN" : "Orbit"}</span>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs">{r.sku}</td>
                  <td className="px-3 py-3 text-right tabular">Rp {Number(r.price).toLocaleString("id-ID")}</td>
                  <td className="px-3 py-3 text-right">
                    <span className={`rounded-lg px-2.5 py-1 text-xs ${st.cls}`}>{st.label}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Link href="/history" className="text-[13px] text-[#67e8f9] hover:text-[#a5f3fc]">Lihat semua riwayat →</Link>
    </section>
  );
}
