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
import { Copy, Eye, Send, RefreshCw, Search, Loader2 } from "lucide-react";
import { ReceiptModal } from "./receipt-modal";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { HistorySummaryCards } from "./history-summary-cards";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { useToast } from "@/components/ui/toast";

interface TrxData {
  ref_id: string;
  asset_id?: number;
  nama_stasiun: string;
  meter_number?: string;
  phone_number?: string;
  sku: string;
  price: number;
  status: string;
  token_sn?: string;
  sn_ref?: string;
  wa_sent_at?: string | null;
  created_at: string;
  message?: string;
  raw_response?: unknown;
}

interface HistoryTableProps {
  data: TrxData[];
  type: "PLN" | "ORBIT";
  initialSearch?: string;
}

export function HistoryTable({
  data,
  type,
  initialSearch = "",
}: HistoryTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [selectedTrx, setSelectedTrx] = useState<TrxData | null>(null);
  const [retryTrx, setRetryTrx] = useState<TrxData | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [waFilter, setWaFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");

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
          description: `Notifikasi untuk ${ref_id} berhasil dikirim.`,
          variant: "success",
        });
        router.refresh();
      } else {
        toast({
          title: "Gagal Mengirim WA",
          description: result.error || "Gagal mengirim pesan WhatsApp.",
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

  const confirmRetry = async () => {
    if (!retryTrx) return;

    const target = retryTrx;
    setLoadingId(target.ref_id);
    setRetryTrx(null);

    try {
      const endpoint = type === "PLN" ? "/api/trx/pln" : "/api/trx/orbit";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: target.asset_id,
          sku: target.sku,
        }),
      });

      const result = await res.json();
      if (result.success) {
        toast({
          title: "Pembelian Ulang Diproses",
          description: `Transaksi baru untuk ${target.nama_stasiun} telah dikirim.`,
          variant: "success",
        });
        router.refresh();
      } else {
        toast({
          title: "Pembelian Ulang Gagal",
          description: result.error || "Gagal memproses pembelian ulang.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Terjadi kesalahan saat memproses permintaan.",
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
      (trx.phone_number && trx.phone_number.includes(search)) ||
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
              placeholder={
                type === "PLN"
                  ? "Cari nama stasiun, ID Pelanggan, atau Ref ID..."
                  : "Cari nama stasiun, Nomor Orbit, atau Ref ID..."
              }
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
              <TableHead className="pl-6">Ref ID &amp; Waktu</TableHead>
              <TableHead>Stasiun &amp; Produk</TableHead>
              <TableHead>
                {type === "PLN" ? "ID Pelanggan" : "Nomor Orbit"}
              </TableHead>
              {type === "PLN" && <TableHead>Token PLN</TableHead>}
              <TableHead className="text-right">Harga</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-center">Status WA</TableHead>
              <TableHead className="text-right pr-6">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={type === "PLN" ? 8 : 7} className="p-0">
                  <EmptyState
                    icon={Search}
                    title="Data transaksi tidak ditemukan"
                    description="Sesuaikan kata kunci atau filter status di atas."
                  />
                </TableCell>
              </TableRow>
            ) : (
              pagination.paginatedItems.map((trx) => (
                <TableRow key={trx.ref_id}>
                  <TableCell className="pl-6">
                    <p className="font-mono text-xs font-semibold text-slate-900">
                      {trx.ref_id}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {new Date(trx.created_at).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold text-slate-900">
                      {trx.nama_stasiun}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      {trx.sku}
                    </p>
                  </TableCell>
                  <TableCell>
                    <code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-800">
                      {type === "PLN" ? trx.meter_number : trx.phone_number}
                    </code>
                  </TableCell>
                  {type === "PLN" && (
                    <TableCell>
                      {trx.status === "SUCCESS" && trx.token_sn ? (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(trx.token_sn!)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-900 hover:border-blue-400"
                        >
                          <span>{trx.token_sn}</span>
                          <Copy className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                    Rp {Number(trx.price).toLocaleString("id-ID")}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex flex-col items-center gap-1">
                      <StatusBadge status={trx.status} />
                      {trx.status === "FAILED" && trx.message && (
                        <span
                          className="text-[11px] text-rose-600 max-w-[140px] truncate"
                          title={trx.message}
                        >
                          {trx.message}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {trx.status !== "SUCCESS" ? (
                      <span className="text-slate-400">—</span>
                    ) : trx.wa_sent_at ? (
                      <StatusBadge status="WA_SENT" label="Terkirim" />
                    ) : (
                      <StatusBadge status="WA_PENDING" label="Belum" />
                    )}
                  </TableCell>
                  <TableCell className="text-right pr-6">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="icon-sm"
                        variant="outline"
                        aria-label={`Lihat struk ${trx.nama_stasiun}`}
                        onClick={() => setSelectedTrx(trx)}
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </Button>

                      {trx.status === "FAILED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loadingId === trx.ref_id}
                          className="text-rose-700 border-rose-200 hover:bg-rose-50"
                          onClick={() => setRetryTrx(trx)}
                        >
                          {loadingId === trx.ref_id ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            "Beli Ulang"
                          )}
                        </Button>
                      )}

                      {trx.status === "SUCCESS" && (
                        <Button
                          size="sm"
                          disabled={loadingId === trx.ref_id}
                          variant={trx.wa_sent_at ? "outline" : "default"}
                          onClick={() => handleResendWA(trx.ref_id)}
                        >
                          {loadingId === trx.ref_id ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : trx.wa_sent_at ? (
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {trx.wa_sent_at ? "Kirim Ulang" : "Kirim WA"}
                        </Button>
                      )}
                    </div>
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
        itemLabel="transaksi"
      />

      <Dialog
        open={!!retryTrx}
        onOpenChange={(open) => !open && setRetryTrx(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi Pembelian Ulang</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin memproses ulang transaksi ini?
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Stasiun</span>
              <span className="font-semibold text-slate-900">
                {retryTrx?.nama_stasiun}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">SKU</span>
              <span className="font-mono font-semibold text-slate-900">
                {retryTrx?.sku}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tujuan</span>
              <span className="font-mono font-semibold text-slate-900">
                {type === "PLN"
                  ? retryTrx?.meter_number
                  : retryTrx?.phone_number}
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRetryTrx(null)}>
              Batal
            </Button>
            <Button onClick={confirmRetry}>Ya, Proses Sekarang</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedTrx && (
        <ReceiptModal
          open={!!selectedTrx}
          onOpenChange={(open) => !open && setSelectedTrx(null)}
          type={type}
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
              ? "Transaksi berhasil."
              : "Sedang diproses.")
          }
          sn={type === "PLN" ? selectedTrx.token_sn : selectedTrx.sn_ref}
          ref_id={selectedTrx.ref_id}
          price={selectedTrx.price}
          raw_response={selectedTrx.raw_response}
          station_name={selectedTrx.nama_stasiun}
          customer_no={
            type === "PLN" ? selectedTrx.meter_number : selectedTrx.phone_number
          }
          created_at={selectedTrx.created_at}
        />
      )}
    </div>
  );
}
