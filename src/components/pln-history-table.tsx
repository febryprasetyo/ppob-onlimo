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
import { Copy, Send, RefreshCw, Eye, Search, Loader2 } from "lucide-react";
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

interface TrxData {
  ref_id: string;
  nama_stasiun: string;
  meter_number?: string;
  sku: string;
  price: number;
  status: string;
  token_sn?: string;
  wa_sent_at?: string | null;
  created_at: string;
  message?: string;
  raw_response?: any;
}

interface PlnHistoryTableProps {
  data: TrxData[];
  initialSearch?: string;
}

export function PlnHistoryTable({
  data,
  initialSearch = "",
}: PlnHistoryTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [selectedTrx, setSelectedTrx] = useState<TrxData | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [waFilter, setWaFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");

  const availableMonths = Array.from(
    new Set(
      data.map((trx) => {
        const date = new Date(trx.created_at);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
          2,
          "0"
        )}`;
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
      title: "Token Disalin",
      description: `${text} berhasil disalin ke clipboard.`,
      variant: "success",
    });
  };

  const handleResendWA = async (ref_id: string) => {
    setLoadingId(ref_id);
    try {
      const res = await fetch("/api/trx/resend-wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref_id }),
      });
      const result = await res.json();
      if (result.success) {
        toast({
          title: "WhatsApp Terkirim",
          description: `Notifikasi struk untuk ${ref_id} berhasil dikirim.`,
          variant: "success",
        });
        router.refresh();
      } else {
        toast({
          title: "Gagal Mengirim WA",
          description: result.error || "Terjadi kesalahan saat mengirim pesan WA.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Gagal menghubungi server pengiriman WA.",
        variant: "error",
      });
    } finally {
      setLoadingId(null);
    }
  };

  const filteredData = data.filter((trx) => {
    const q = search.toLowerCase();
    const matchesSearch =
      trx.nama_stasiun.toLowerCase().includes(q) ||
      trx.ref_id.toLowerCase().includes(q) ||
      (trx.meter_number && trx.meter_number.includes(search));

    let matchesFilter = true;
    if (waFilter === "sent") {
      matchesFilter = !!trx.wa_sent_at;
    } else if (waFilter === "not_sent") {
      matchesFilter = !trx.wa_sent_at && trx.status === "SUCCESS";
    } else if (waFilter === "failed") {
      matchesFilter = trx.status === "FAILED";
    }

    let matchesMonth = true;
    if (monthFilter !== "all") {
      const trxDate = new Date(trx.created_at);
      const trxMonthYear = `${trxDate.getFullYear()}-${String(
        trxDate.getMonth() + 1
      ).padStart(2, "0")}`;
      matchesMonth = trxMonthYear === monthFilter;
    }

    return matchesSearch && matchesFilter && matchesMonth;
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
              placeholder="Cari nama stasiun, ID Pelanggan, atau Ref ID..."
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
          <div className="w-full md:w-52">
            <Select
              value={waFilter}
              onValueChange={(val) => {
                setWaFilter(val);
                pagination.setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="sent">WA Terkirim</SelectItem>
                <SelectItem value="not_sent">WA Belum Kirim</SelectItem>
                <SelectItem value="failed">Transaksi Gagal</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-6">Waktu</TableHead>
              <TableHead>Stasiun &amp; ID Meter</TableHead>
              <TableHead>Token Listrik (SN)</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-center">Status WA</TableHead>
              <TableHead className="text-right pr-6">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="p-0">
                  <EmptyState
                    icon={Search}
                    title="Data transaksi tidak ditemukan"
                    description="Coba ubah kata kunci pencarian atau filter bulan."
                  />
                </TableCell>
              </TableRow>
            ) : (
              pagination.paginatedItems.map((trx) => {
                const isSuccess = trx.status === "SUCCESS";
                const isWaSent = !!trx.wa_sent_at;

                let tokenCode = trx.token_sn || "-";
                let tokenDetails = "";

                if (trx.token_sn && trx.token_sn.includes("/")) {
                  const parts = trx.token_sn.split("/");
                  tokenCode = parts[0];
                  tokenDetails = parts.slice(1).join(" / ");
                }

                return (
                  <TableRow key={trx.ref_id}>
                    <TableCell className="pl-6 align-top">
                      <p className="font-medium text-slate-900 tabular-nums">
                        {new Date(trx.created_at).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {new Date(trx.created_at).toLocaleTimeString("id-ID", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        WIB
                      </p>
                    </TableCell>
                    <TableCell className="align-top">
                      <p className="font-semibold text-slate-900">
                        {trx.nama_stasiun}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        ID: {trx.meter_number}
                      </p>
                    </TableCell>
                    <TableCell className="align-top max-w-[300px]">
                      {isSuccess && trx.token_sn ? (
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => copyToClipboard(tokenCode.trim())}
                            title="Klik untuk menyalin token"
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-sm font-semibold text-slate-900 transition-colors hover:border-blue-400 hover:bg-blue-50"
                          >
                            <span>{tokenCode.trim()}</span>
                            <Copy
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                          </button>
                          {tokenDetails && (
                            <p className="text-xs text-slate-500 break-words whitespace-normal">
                              {tokenDetails}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {trx.status === "FAILED"
                            ? trx.message || "Transaksi gagal"
                            : "Sedang diproses..."}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-center align-top">
                      <StatusBadge status={trx.status} />
                    </TableCell>
                    <TableCell className="text-center align-top">
                      {!isSuccess ? (
                        <span className="text-slate-400">—</span>
                      ) : isWaSent ? (
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <StatusBadge status="WA_SENT" label="Terkirim" />
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {new Date(trx.wa_sent_at!).toLocaleTimeString(
                              "id-ID",
                              { hour: "2-digit", minute: "2-digit" }
                            )}
                          </span>
                        </div>
                      ) : (
                        <StatusBadge status="WA_PENDING" label="Belum" />
                      )}
                    </TableCell>
                    <TableCell className="text-right pr-6 align-top">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label={`Lihat struk ${trx.nama_stasiun}`}
                          onClick={() => setSelectedTrx(trx)}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        {isSuccess && (
                          <Button
                            size="sm"
                            variant={isWaSent ? "outline" : "default"}
                            disabled={loadingId === trx.ref_id}
                            onClick={() => handleResendWA(trx.ref_id)}
                          >
                            {loadingId === trx.ref_id ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : isWaSent ? (
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {isWaSent ? "Kirim Ulang" : "Kirim WA"}
                          </Button>
                        )}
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
          type="PLN"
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
              ? "Token berhasil diterbitkan."
              : "Sedang diproses.")
          }
          sn={selectedTrx.token_sn}
          ref_id={selectedTrx.ref_id}
          price={selectedTrx.price}
          raw_response={selectedTrx.raw_response}
          station_name={selectedTrx.nama_stasiun}
          customer_no={selectedTrx.meter_number}
          created_at={selectedTrx.created_at}
        />
      )}
    </div>
  );
}
