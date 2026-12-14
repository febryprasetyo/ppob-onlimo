"use client";

import { useState, useMemo } from "react";
import {
  Search,
  Printer,
  Receipt,
  Wallet,
  Layers,
  Eye,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ReceiptModal } from "@/components/receipt-modal";
import { handlePrintWithTitle } from "../utils/print-helper";

export interface RecurringStrukItem {
  ref_id: string;
  target_id: number;
  group_id: number;
  group_name_snapshot: string;
  lokasi_snapshot: string;
  customer_no: string;
  sku: string;
  product_name_snapshot?: string | null;
  price: number;
  status: string;
  sn_ref?: string | null;
  message?: string | null;
  raw_response?: string | null;
  created_at: string;
}

export interface RecurringStrukGroup {
  id: number;
  name: string;
  code?: string | null;
  is_active?: boolean;
}

interface RecurringStrukSectionProps {
  data: RecurringStrukItem[];
  groups: RecurringStrukGroup[];
}

export function RecurringStrukSection({
  data,
  groups,
}: RecurringStrukSectionProps) {
  const [groupFilter, setGroupFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedTrx, setSelectedTrx] = useState<RecurringStrukItem | null>(
    null
  );
  const [printViewMode, setPrintViewMode] = useState<"grid" | "recap" | null>(
    null
  );

  const groupOptions = useMemo(() => {
    const map = new Map<string, string>();
    groups.forEach((g) => {
      map.set(String(g.id), g.name);
    });
    data.forEach((trx) => {
      const key = String(trx.group_id);
      if (!map.has(key) && trx.group_name_snapshot) {
        map.set(key, trx.group_name_snapshot);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [groups, data]);

  const availableMonths = useMemo(() => {
    return Array.from(
      new Set(
        data.map((trx) => {
          const d = new Date(trx.created_at);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
            2,
            "0"
          )}`;
        })
      )
    )
      .sort()
      .reverse();
  }, [data]);

  const formatMonthLabel = (monthYear: string) => {
    const [year, month] = monthYear.split("-");
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1);
    return date.toLocaleString("id-ID", { month: "long", year: "numeric" });
  };

  const formatRupiah = (amount: number) =>
    new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((trx) => {
      const matchesGroup =
        groupFilter === "all" || String(trx.group_id) === groupFilter;

      let matchesMonth = true;
      if (monthFilter !== "all") {
        const d = new Date(trx.created_at);
        const my = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          "0"
        )}`;
        matchesMonth = my === monthFilter;
      }

      const matchesSearch =
        !q ||
        trx.lokasi_snapshot.toLowerCase().includes(q) ||
        trx.customer_no.toLowerCase().includes(q) ||
        trx.sku.toLowerCase().includes(q) ||
        trx.ref_id.toLowerCase().includes(q) ||
        (trx.product_name_snapshot || "").toLowerCase().includes(q) ||
        (trx.group_name_snapshot || "").toLowerCase().includes(q);

      return matchesGroup && matchesMonth && matchesSearch;
    });
  }, [data, groupFilter, monthFilter, search]);

  const pagination = usePagination(filteredData, 10);

  const totalNominal = useMemo(
    () => filteredData.reduce((sum, trx) => sum + Number(trx.price || 0), 0),
    [filteredData]
  );

  const uniqueTargetsCount = useMemo(
    () => new Set(filteredData.map((t) => t.target_id)).size,
    [filteredData]
  );

  const uniqueGroupsCount = useMemo(
    () => new Set(filteredData.map((t) => t.group_id)).size,
    [filteredData]
  );

  const selectedGroupLabel =
    groupFilter === "all"
      ? "Semua Grup"
      : groupOptions.find((g) => g.id === groupFilter)?.name || "Grup Terpilih";

  const reportMonthLabel =
    monthFilter === "all" ? "Semua Bulan" : formatMonthLabel(monthFilter);

  const sortedForPrint = useMemo(
    () =>
      [...filteredData].sort((a, b) =>
        a.lokasi_snapshot.localeCompare(b.lokasi_snapshot)
      ),
    [filteredData]
  );

  const gridPages = useMemo(() => {
    const pages: RecurringStrukItem[][] = [];
    const chunkSize = 9;
    for (let i = 0; i < sortedForPrint.length; i += chunkSize) {
      pages.push(sortedForPrint.slice(i, i + chunkSize));
    }
    return pages;
  }, [sortedForPrint]);

  const handlePrintGrid = () => {
    handlePrintWithTitle(
      "portrait",
      "receipts",
      "Layanan-Berkala",
      monthFilter,
      () => setPrintViewMode("grid"),
      () => setPrintViewMode(null)
    );
  };

  const handlePrintRecap = () => {
    handlePrintWithTitle(
      "portrait",
      "table",
      "Layanan-Berkala",
      monthFilter,
      () => setPrintViewMode("recap"),
      () => setPrintViewMode(null)
    );
  };

  return (
    <>
      {/* Screen UI */}
      <div className="no-print space-y-5">
        {/* Summary Stats Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="Struk Cocok Filter"
            value={filteredData.length}
            subtitle={`${uniqueTargetsCount} lokasi • ${uniqueGroupsCount} grup`}
            icon={Receipt}
          />
          <StatCard
            title="Total Nilai Transaksi"
            value={`Rp ${formatRupiah(totalNominal)}`}
            subtitle={`Periode: ${reportMonthLabel}`}
            icon={Wallet}
            tone="primary"
          />
          <StatCard
            title="Cakupan Grup"
            value={selectedGroupLabel}
            subtitle="Hanya transaksi berstatus SUCCESS"
            icon={Layers}
          />
        </div>

        {/* Filters & Print Actions */}
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  placeholder="Cari lokasi, nomor tujuan, SKU, atau Ref ID..."
                  className="pl-10"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    pagination.setPage(1);
                  }}
                />
              </div>

              <div className="w-full md:w-56">
                <Select
                  value={groupFilter}
                  onValueChange={(val) => {
                    setGroupFilter(val);
                    pagination.setPage(1);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Grup" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Grup</SelectItem>
                    {groupOptions.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-full md:w-52">
                <Select
                  value={monthFilter}
                  onValueChange={(val) => {
                    setMonthFilter(val);
                    pagination.setPage(1);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih Bulan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Bulan</SelectItem>
                    {availableMonths.map((m) => (
                      <SelectItem key={m} value={m}>
                        {formatMonthLabel(m)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={handlePrintGrid}
                disabled={filteredData.length === 0}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Cetak Grid Struk
              </Button>
              <Button
                onClick={handlePrintRecap}
                disabled={filteredData.length === 0}
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Cetak Rekap Ringkas
              </Button>
            </div>
          </div>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-6">Tanggal &amp; Ref ID</TableHead>
                    <TableHead>Lokasi &amp; Grup</TableHead>
                    <TableHead>No Tujuan</TableHead>
                    <TableHead>Produk / SKU</TableHead>
                    <TableHead>Serial Number</TableHead>
                    <TableHead className="text-right">Nominal</TableHead>
                    <TableHead className="text-right pr-6">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="p-0">
                        <EmptyState
                          icon={Receipt}
                          title="Struk layanan berkala tidak ditemukan"
                          description="Sesuaikan filter grup, bulan, atau kata kunci pencarian."
                        />
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagination.paginatedItems.map((trx) => (
                      <TableRow key={trx.ref_id}>
                        <TableCell className="pl-6 align-top">
                          <p className="font-medium text-slate-900 tabular-nums">
                            {new Date(trx.created_at).toLocaleDateString(
                              "id-ID",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                            {trx.ref_id}
                          </p>
                        </TableCell>
                        <TableCell className="align-top">
                          <p className="font-semibold text-slate-900">
                            {trx.lokasi_snapshot}
                          </p>
                          <Badge
                            variant="outline"
                            className="mt-1 bg-slate-50 text-slate-600 border-slate-200 text-[11px] font-normal"
                          >
                            {trx.group_name_snapshot}
                          </Badge>
                        </TableCell>
                        <TableCell className="align-top font-mono text-xs text-slate-700">
                          {trx.customer_no}
                        </TableCell>
                        <TableCell className="align-top">
                          <p className="text-xs font-medium text-slate-800">
                            {trx.product_name_snapshot || trx.sku}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {trx.sku}
                          </p>
                        </TableCell>
                        <TableCell className="align-top max-w-[200px]">
                          <span className="font-mono text-xs text-slate-700 break-all">
                            {trx.sn_ref || "-"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right align-top font-semibold text-emerald-700 tabular-nums">
                          Rp {formatRupiah(Number(trx.price || 0))}
                        </TableCell>
                        <TableCell className="text-right pr-6 align-top">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedTrx(trx)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Lihat / Unduh PNG
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <TablePagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              itemLabel="struk"
            />
          </CardContent>
        </Card>
      </div>

      {/* Receipt Preview / PNG Download Modal */}
      {selectedTrx && (
        <ReceiptModal
          open={!!selectedTrx}
          onOpenChange={(open) => !open && setSelectedTrx(null)}
          type="RECURRING"
          status="success"
          title="Transaksi Berhasil"
          message={selectedTrx.message || "Transaksi layanan berkala berhasil."}
          sn={selectedTrx.sn_ref || undefined}
          ref_id={selectedTrx.ref_id}
          price={Number(selectedTrx.price || 0)}
          raw_response={selectedTrx.raw_response}
          station_name={selectedTrx.lokasi_snapshot}
          customer_no={selectedTrx.customer_no}
          created_at={selectedTrx.created_at}
          group_name={selectedTrx.group_name_snapshot}
          product_name={selectedTrx.product_name_snapshot || undefined}
          sku={selectedTrx.sku}
        />
      )}

      {/* Print-only Views (isolated cleanly from KLHK PLN/Orbit print elements) */}
      {printViewMode === "grid" && (
        <div className="hidden print:block text-black bg-white">
          {gridPages.map((pageItems, pageIdx) => (
            <div
              key={pageIdx}
              className={
                pageIdx < gridPages.length - 1 ? "break-after-page" : undefined
              }
            >
              <div className="text-center border-b-2 border-slate-700 pb-2 mb-3">
                <div className="text-sm font-extrabold tracking-wide">
                  STRUK LAYANAN BERKALA (NON-ONLIMO)
                </div>
                <div className="text-[11px] font-semibold mt-0.5">
                  {selectedGroupLabel} &bull; Periode: {reportMonthLabel} &bull;
                  Halaman {pageIdx + 1} dari {gridPages.length}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {pageItems.map((trx) => (
                  <div
                    key={trx.ref_id}
                    className="break-inside-avoid flex flex-col"
                  >
                    <div className="border border-slate-500 p-2 font-mono text-[9px] leading-snug flex-1 flex flex-col justify-between bg-white">
                      <div>
                        <div className="text-center mb-2">
                          <div className="font-bold text-[10px]">
                            ** Ebiznet Multipayment **
                          </div>
                          <div className="text-[9px]">
                            {new Date(trx.created_at)
                              .toLocaleString("id-ID", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                              .replace(/\./g, ":")}
                          </div>
                          <div className="text-[9px] font-semibold mt-1">
                            LAYANAN BERKALA
                          </div>
                        </div>

                        <div className="space-y-0.5">
                          <div className="flex">
                            <span className="w-14 shrink-0">GRUP</span>
                            <span className="mr-1">:</span>
                            <span className="break-words">
                              {trx.group_name_snapshot}
                            </span>
                          </div>
                          <div className="flex">
                            <span className="w-14 shrink-0">TUJUAN</span>
                            <span className="mr-1">:</span>
                            <span className="break-all">{trx.customer_no}</span>
                          </div>
                          <div className="flex">
                            <span className="w-14 shrink-0">PRODUK</span>
                            <span className="mr-1">:</span>
                            <span className="break-words">
                              {trx.product_name_snapshot || trx.sku}
                            </span>
                          </div>
                          <div className="flex">
                            <span className="w-14 shrink-0">NO REF</span>
                            <span className="mr-1">:</span>
                            <span className="text-[8px] break-all">
                              {trx.ref_id}
                            </span>
                          </div>
                          {trx.sn_ref && (
                            <div className="flex">
                              <span className="w-14 shrink-0">SN</span>
                              <span className="mr-1">:</span>
                              <span className="text-[8px] break-all font-semibold">
                                {trx.sn_ref}
                              </span>
                            </div>
                          )}
                          <div className="flex">
                            <span className="w-14 shrink-0">STATUS</span>
                            <span className="mr-1">:</span>
                            <span>BERHASIL</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 pt-1.5 border-t border-dashed border-slate-400">
                        <div className="flex font-bold">
                          <span className="w-14 shrink-0">HARGA</span>
                          <span className="mr-1">:</span>
                          <span>Rp</span>
                          <span className="flex-1 text-right">
                            {formatRupiah(Number(trx.price || 0))}
                          </span>
                        </div>
                        <div className="text-center mt-1.5 text-[8px]">
                          TERIMA KASIH
                        </div>
                      </div>
                    </div>

                    <div className="mt-1 border border-slate-500 px-1.5 py-1 text-center text-[9px] font-extrabold uppercase tracking-wide">
                      {trx.lokasi_snapshot}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {printViewMode === "recap" && (
        <div className="hidden print:block text-black bg-white">
          <div className="text-center mb-3">
            <h2 className="text-sm font-extrabold tracking-wide m-0">
              REKAP RINGKAS TRANSAKSI LAYANAN BERKALA
            </h2>
            <p className="text-[11px] font-semibold text-slate-700 mt-1 mb-0">
              {selectedGroupLabel} &bull; Periode: {reportMonthLabel}
            </p>
          </div>

          <table className="w-full border-collapse text-[9.5px]">
            <thead>
              <tr>
                <th className="border border-slate-700 px-2 py-1.5 text-center w-8">
                  No
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">
                  Tanggal
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">
                  Grup
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">
                  Lokasi
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">
                  No Tujuan
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">
                  Produk / SKU
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">
                  SN / Ref ID
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">
                  Nominal (Rp)
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedForPrint.map((trx, idx) => (
                <tr key={trx.ref_id} className="break-inside-avoid">
                  <td className="border border-slate-400 px-2 py-1 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-400 px-2 py-1 whitespace-nowrap">
                    {new Date(trx.created_at).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="border border-slate-400 px-2 py-1">
                    {trx.group_name_snapshot}
                  </td>
                  <td className="border border-slate-400 px-2 py-1 font-semibold">
                    {trx.lokasi_snapshot}
                  </td>
                  <td className="border border-slate-400 px-2 py-1 font-mono">
                    {trx.customer_no}
                  </td>
                  <td className="border border-slate-400 px-2 py-1">
                    {trx.product_name_snapshot || trx.sku} ({trx.sku})
                  </td>
                  <td className="border border-slate-400 px-2 py-1 font-mono text-[8.5px] break-all">
                    {trx.sn_ref || trx.ref_id}
                  </td>
                  <td className="border border-slate-400 px-2 py-1 text-right whitespace-nowrap">
                    {formatRupiah(Number(trx.price || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td
                  colSpan={7}
                  className="border border-slate-700 border-t-2 px-2 py-1.5 text-right font-extrabold"
                >
                  TOTAL ({sortedForPrint.length} Transaksi)
                </td>
                <td className="border border-slate-700 border-t-2 px-2 py-1.5 text-right font-extrabold whitespace-nowrap">
                  Rp {formatRupiah(totalNominal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}
