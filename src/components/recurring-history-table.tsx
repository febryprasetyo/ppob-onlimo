"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Eye, RefreshCw, Search, Loader2 } from "lucide-react";
import { ReceiptModal } from "./receipt-modal";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HistorySummaryCards } from "./history-summary-cards";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { useToast } from "@/components/ui/toast";

export interface RecurringTrxData {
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
  is_billed?: boolean;
  executed_by?: string | null;
  created_at: string;
}

interface RecurringHistoryTableProps {
  data: RecurringTrxData[];
  initialSearch?: string;
}

export function RecurringHistoryTable({
  data,
  initialSearch = "",
}: RecurringHistoryTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [selectedTrx, setSelectedTrx] = useState<RecurringTrxData | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");

  const availableGroups = Array.from(
    new Set(data.map((trx) => trx.group_name_snapshot).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const availableMonths = Array.from(
    new Set(
      data.map((trx) => {
        const d = new Date(trx.created_at);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      })
    )
  )
    .sort()
    .reverse();

  const formatMonthLabel = (monthYear: string) => {
    const [year, month] = monthYear.split("-");
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1);
    return date.toLocaleString("id-ID", { month: "long", year: "numeric" });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Berhasil Disalin",
      description: `${text} disalin ke clipboard.`,
      variant: "success",
    });
  };

  const handleCheckStatus = async (ref_id: string) => {
    setCheckingId(ref_id);
    try {
      const res = await fetch(
        `/api/trx/check-status?type=RECURRING&ref_id=${encodeURIComponent(ref_id)}`
      );
      const result = await res.json();
      if (!res.ok || !result.success) {
        toast({
          title: "Gagal Cek Status",
          description: result.error || "Tidak dapat memeriksa status transaksi.",
          variant: "error",
        });
        return;
      }

      toast({
        title: "Status Diperbarui",
        description: `Status ${ref_id}: ${result.status}`,
        variant:
          result.status === "SUCCESS"
            ? "success"
            : result.status === "FAILED"
              ? "error"
              : "info",
      });
      router.refresh();
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Gagal menghubungi server pengecekan status.",
        variant: "error",
      });
    } finally {
      setCheckingId(null);
    }
  };

  const filteredData = data.filter((trx) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      trx.lokasi_snapshot.toLowerCase().includes(q) ||
      trx.group_name_snapshot.toLowerCase().includes(q) ||
      trx.customer_no.toLowerCase().includes(q) ||
      trx.sku.toLowerCase().includes(q) ||
      trx.ref_id.toLowerCase().includes(q) ||
      (trx.product_name_snapshot || "").toLowerCase().includes(q) ||
      (trx.sn_ref || "").toLowerCase().includes(q);

    const matchesGroup =
      groupFilter === "all" || trx.group_name_snapshot === groupFilter;

    const matchesStatus =
      statusFilter === "all" || trx.status === statusFilter;

    let matchesMonth = true;
    if (monthFilter !== "all") {
      const d = new Date(trx.created_at);
      const monthYear = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      matchesMonth = monthYear === monthFilter;
    }

    return matchesSearch && matchesGroup && matchesStatus && matchesMonth;
  });

  const stats = {
    total: filteredData.length,
    success: filteredData.filter((h) => h.status === "SUCCESS").length,
    pending: filteredData.filter((h) => h.status === "PENDING").length,
    failed: filteredData.filter((h) => h.status === "FAILED").length,
  };

  const pagination = usePagination(filteredData, 10);

  return (
    <div>
      <div className="p-5 space-y-5 border-b border-slate-100">
        <HistorySummaryCards stats={stats} />

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Cari lokasi, nomor tujuan, SKU, SN, atau Ref ID..."
              className="pl-10"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                pagination.setPage(1);
              }}
            />
          </div>

          <div className="w-full md:w-52">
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
                {availableGroups.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full md:w-48">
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

          <div className="w-full md:w-44">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                pagination.setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="SUCCESS">Berhasil</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="FAILED">Gagal</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-6">Ref ID &amp; Waktu</TableHead>
              <TableHead>Lokasi &amp; Grup</TableHead>
              <TableHead>Tujuan &amp; Produk</TableHead>
              <TableHead>SN / Catatan</TableHead>
              <TableHead className="text-right">Harga</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right pr-6">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="p-0">
                  <EmptyState
                    icon={Search}
                    title="Data transaksi berkala tidak ditemukan"
                    description="Sesuaikan kata kunci, grup, atau filter status di atas."
                  />
                </TableCell>
              </TableRow>
            ) : (
              pagination.paginatedItems.map((trx) => {
                const isSuccess = trx.status === "SUCCESS";
                const isPending = trx.status === "PENDING";

                return (
                  <TableRow key={trx.ref_id}>
                    <TableCell className="pl-6 align-top">
                      <p className="font-mono text-xs font-semibold text-slate-900">
                        {trx.ref_id}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {new Date(trx.created_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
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
                    <TableCell className="align-top">
                      <code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-800">
                        {trx.customer_no}
                      </code>
                      <p className="mt-1 text-xs text-slate-600">
                        {trx.product_name_snapshot || trx.sku}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {trx.sku}
                      </p>
                    </TableCell>
                    <TableCell className="align-top max-w-[260px]">
                      {isSuccess && trx.sn_ref ? (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(trx.sn_ref!)}
                          title="Klik untuk menyalin SN"
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-900 hover:border-blue-400 hover:bg-blue-50 break-all text-left"
                        >
                          <span>{trx.sn_ref}</span>
                          <Copy
                            className="h-3 w-3 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 break-words">
                          {trx.status === "FAILED"
                            ? trx.message || "Transaksi gagal"
                            : isPending
                              ? trx.message || "Sedang diproses..."
                              : "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right align-top font-semibold text-emerald-700 tabular-nums">
                      Rp {Number(trx.price || 0).toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="text-center align-top">
                      <StatusBadge status={trx.status} />
                    </TableCell>
                    <TableCell className="text-right pr-6 align-top">
                      <div className="flex justify-end gap-2">
                        {isPending && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={checkingId === trx.ref_id}
                            onClick={() => handleCheckStatus(trx.ref_id)}
                          >
                            {checkingId === trx.ref_id ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <RefreshCw
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                            Cek Status
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Lihat struk ${trx.lokasi_snapshot}`}
                          onClick={() => setSelectedTrx(trx)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Struk
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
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
        itemLabel="transaksi"
      />

      {selectedTrx && (
        <ReceiptModal
          open={!!selectedTrx}
          onOpenChange={(open) => !open && setSelectedTrx(null)}
          type="RECURRING"
          status={
            selectedTrx.status === "SUCCESS"
              ? "success"
              : selectedTrx.status === "FAILED"
                ? "failed"
                : "pending"
          }
          title={
            selectedTrx.status === "SUCCESS"
              ? "Transaksi Berhasil"
              : selectedTrx.status === "FAILED"
                ? "Transaksi Gagal"
                : "Transaksi Diproses"
          }
          message={
            selectedTrx.message ||
            (selectedTrx.status === "SUCCESS"
              ? "Transaksi layanan berkala berhasil."
              : selectedTrx.status === "FAILED"
                ? "Transaksi gagal."
                : "Sedang diproses.")
          }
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
    </div>
  );
}
