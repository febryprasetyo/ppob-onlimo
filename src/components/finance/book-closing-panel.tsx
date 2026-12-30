"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, LockOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { BookYearSelect } from "@/components/book-year-select";
import type { BookYearSummary } from "@/lib/book-year";

interface BookYearDetail {
  year: number;
  can_close: boolean;
  closed_at: string | null;
  closed_by: string | null;
  summary: BookYearSummary;
}

interface BookClosingPanelProps {
  year: number;
  years: number[];
  isAdmin: boolean;
  onYearChange: (year: number) => void;
}

const CATEGORY_LABELS = [
  ["pln", "Token PLN stasiun"],
  ["orbit", "Internet Orbit stasiun"],
  ["recurring", "Layanan Berkala"],
  ["emoney", "Top Up E-Money"],
  ["topup", "Kasir PPOB"],
] as const;

const rupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

export function BookClosingPanel({ year, years, isAdmin, onYearChange }: BookClosingPanelProps) {
  const { toast } = useToast();
  const [detail, setDetail] = useState<BookYearDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/finance/book-years/${year}`, { signal });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setDetail(json.data);
      setLoadError(null);
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(error instanceof Error ? error.message : "Gagal memuat rekap tahun buku");
    }
  }, [year]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const current = detail?.year === year ? detail : null;
  const closed = !!current?.closed_at;
  const outstanding = current
    ? current.summary.pending_count + current.summary.invoices.unpaid_count
    : 0;

  const handleConfirm = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/finance/book-years/${year}`, {
        method: closed ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: closed ? undefined : JSON.stringify({ accept_outstanding: outstanding > 0 }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      toast({
        title: closed ? "Tahun Buku Dibuka Kembali" : "Tutup Buku Berhasil",
        description: closed
          ? `Tahun buku ${year} terbuka lagi.`
          : `Tahun buku ${year} sudah ditutup.`,
        variant: "success",
      });
    } catch (error) {
      toast({
        title: closed ? "Gagal Membuka Tahun Buku" : "Gagal Tutup Buku",
        description: error instanceof Error ? error.message : "Tidak dapat menghubungi server.",
        variant: "error",
      });
    } finally {
      setSaving(false);
      setConfirmOpen(false);
      load();
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2">
            Rekap Tahun Buku {year}
            {current && (
              <Badge
                variant="outline"
                className={
                  closed
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }
              >
                {closed ? "Sudah ditutup" : "Masih terbuka"}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {closed
              ? `Ditutup ${new Date(current!.closed_at!).toLocaleString("id-ID")} oleh ${current!.closed_by}. Angka di bawah adalah angka saat ditutup.`
              : "Setelah ditutup, pengajuan baru untuk tahun ini ditolak dan transaksi yang sudah selesai tidak berubah lagi."}
          </CardDescription>
        </div>
        <BookYearSelect id="closing-year" year={year} years={years} onChange={onYearChange} />
      </CardHeader>

      <CardContent className="p-0">
        {loadError ? (
          <p className="p-6 text-sm text-red-600">{loadError}</p>
        ) : !current ? (
          <div className="p-6">
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-6">Kategori</TableHead>
                    <TableHead className="text-right">Transaksi Berhasil</TableHead>
                    <TableHead className="text-right">Pending</TableHead>
                    <TableHead className="text-right pr-6">Biaya (HPP)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {CATEGORY_LABELS.map(([key, label]) => (
                    <TableRow key={key}>
                      <TableCell className="pl-6 font-medium text-slate-700">{label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {current.summary[key].count.toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {current.summary[key].pending.toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell className="text-right pr-6 tabular-nums">
                        {rupiah(current.summary[key].total)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="pl-6 font-semibold text-slate-900">Total realisasi</TableCell>
                    <TableCell />
                    <TableCell className="text-right font-semibold tabular-nums">
                      {current.summary.pending_count.toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="text-right pr-6 font-semibold text-slate-900 tabular-nums">
                      {rupiah(current.summary.total_realisasi)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            <div className="border-t border-slate-100 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1 text-sm text-slate-700">
                <p>
                  Pengajuan lunas: {current.summary.invoices.paid_count} (
                  {rupiah(current.summary.invoices.paid_total)})
                </p>
                <p>
                  Pengajuan belum lunas: {current.summary.invoices.unpaid_count} (
                  {rupiah(current.summary.invoices.unpaid_total)})
                </p>
              </div>
              {isAdmin && (closed || current.can_close) && (
                <Button
                  variant={closed ? "outline" : "default"}
                  onClick={() => setConfirmOpen(true)}
                >
                  {closed ? (
                    <LockOpen className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  )}
                  {closed ? "Buka Kembali" : `Tutup Buku ${year}`}
                </Button>
              )}
              {!closed && !current.can_close && (
                <p className="text-sm text-slate-500">
                  Bisa ditutup mulai 1 Januari {year + 1}.
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={closed ? `Buka kembali tahun buku ${year}?` : `Tutup buku ${year}?`}
        description={
          closed
            ? "Rekap saat penutupan akan dihapus dan dihitung ulang ketika buku ditutup lagi."
            : outstanding > 0
              ? `Masih ada ${current?.summary.pending_count} transaksi pending dan ${current?.summary.invoices.unpaid_count} pengajuan belum lunas. Keduanya masih bisa diselesaikan setelah tutup buku, tetapi rekap tidak ikut berubah.`
              : "Semua transaksi dan pengajuan sudah selesai. Data tetap bisa dilihat lewat pilihan tahun buku."
        }
        confirmLabel={closed ? "Ya, Buka Kembali" : outstanding > 0 ? "Tetap Tutup Buku" : "Ya, Tutup Buku"}
        variant={!closed && outstanding > 0 ? "destructive" : "default"}
        loading={saving}
        onConfirm={handleConfirm}
      />
    </Card>
  );
}
