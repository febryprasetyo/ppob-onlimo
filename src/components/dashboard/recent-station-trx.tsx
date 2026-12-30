"use client";

import { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatTime } from "@/lib/format";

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
        <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <TabsList aria-label="Filter jenis">
            {tabs.map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className="-mx-5">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">Waktu</TableHead>
              <TableHead>Stasiun</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead>Produk</TableHead>
              <TableHead className="text-right">Nominal</TableHead>
              <TableHead className="pr-5 text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                  Belum ada transaksi.
                </TableCell>
              </TableRow>
            )}
            {shown.map((r) => (
              <TableRow key={`${r.type}-${r.ref_id}`}>
                <TableCell className="pl-5">
                  <p className="tabular-nums">{formatDate(r.created_at)}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{formatTime(r.created_at)}</p>
                </TableCell>
                <TableCell className="font-semibold text-slate-900">{r.nama_stasiun}</TableCell>
                <TableCell className="text-xs">
                  <span className={r.type === "PLN" ? "text-[#67e8f9]" : "text-[#c4b5fd]"}>
                    ● {r.type === "PLN" ? "PLN" : "Orbit"}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-xs">{r.sku}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  Rp {Number(r.price).toLocaleString("id-ID")}
                </TableCell>
                <TableCell className="pr-5 text-right">
                  <StatusBadge status={r.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Link href="/history" className="text-[13px] text-[#67e8f9] hover:text-[#a5f3fc]">Lihat semua riwayat →</Link>
    </section>
  );
}
