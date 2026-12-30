"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CreditCard,
  Plus,
  FileText,
  Eye,
  Zap,
  Wifi,
  Repeat,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { NewInvoiceDialog } from "@/components/finance/new-invoice-dialog";
import { BookClosingPanel } from "@/components/finance/book-closing-panel";
import { BookYearSelect } from "@/components/book-year-select";

interface InvoiceSummaryRow {
  id: string;
  invoice_no: string;
  period: string;
  total_amount: number | string;
  status: string;
  created_at: string;
}

interface ReportDetailRow {
  created_at: string;
  category: string;
  asset_name: string;
  group_name?: string | null;
  detail?: string | null;
  sku?: string | null;
  price: number | string;
  status?: string;
}

interface ReportData {
  summary: {
    pln: number;
    orbit: number;
    recurring: number;
    total: number;
  };
  details: ReportDetailRow[];
}

function FinancePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { toast } = useToast();

  const currentTab = searchParams.get("tab") || "deposit";

  const [invoices, setInvoices] = useState<InvoiceSummaryRow[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [newInvOpen, setNewInvOpen] = useState(false);
  const [confirmPayInvoice, setConfirmPayInvoice] =
    useState<InvoiceSummaryRow | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [filter, setFilter] = useState({
    month: String(new Date().getMonth() + 1),
    year: String(new Date().getFullYear()),
    scope: "all",
  });

  const [bookYear, setBookYear] = useState(new Date().getFullYear());
  const [bookYears, setBookYears] = useState<number[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const invPagination = usePagination(invoices, 10);
  const setInvoicePage = invPagination.setPage;
  const realizationPagination = usePagination(report?.details ?? [], 15);

  const onTabChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const fetchBookYears = useCallback(async () => {
    try {
      const res = await fetch("/api/finance/book-years");
      const json = await res.json();
      if (json.success) {
        setBookYears(json.data.years);
        setIsAdmin(json.data.is_admin);
      }
    } catch {
      // Pilihan tahun tetap menampilkan tahun berjalan
    }
  }, []);

  const fetchInvoices = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/finance/invoices?year=${bookYear}`, { signal });
      const json = await res.json();
      if (json.success) setInvoices(json.data);
    } catch {
      if (signal?.aborted) return;
      toast({
        title: "Gagal Memuat Invoice",
        description: "Tidak dapat mengambil daftar pengajuan deposit.",
        variant: "error",
      });
    }
  }, [bookYear, toast]);

  const fetchReport = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/finance/report?month=${filter.month}&year=${filter.year}&scope=${filter.scope}`
      );
      const json = await res.json();
      if (json.success) setReport(json.data);
    } catch {
      toast({
        title: "Gagal Memuat Laporan",
        description: "Tidak dapat mengambil laporan realisasi keuangan.",
        variant: "error",
      });
    }
  }, [filter.month, filter.year, filter.scope, toast]);

  const handleConfirmPaid = async () => {
    if (!confirmPayInvoice) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/finance/invoices/${confirmPayInvoice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID" }),
      });
      const json = await res.json();
      if (json.success) {
        toast({
          title: "Status Invoice Diperbarui",
          description: `Invoice ${confirmPayInvoice.invoice_no} ditandai LUNAS.`,
          variant: "success",
        });
        setConfirmPayInvoice(null);
        fetchInvoices();
      } else {
        toast({
          title: "Gagal Memperbarui Status",
          description: json.error || "Gagal memperbarui status invoice.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Tidak dapat menghubungi server.",
        variant: "error",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExportCsv = () => {
    if (!report || !report.details || report.details.length === 0) return;

    const escapeCsv = (val: string | number | null | undefined) => {
      const str = String(val ?? "");
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      "Waktu",
      "Kategori",
      "Grup",
      "Nama Aset",
      "SN / Ref Info",
      "Biaya HPP (Rp)",
    ];
    const rows = report.details.map((trx) => [
      escapeCsv(new Date(trx.created_at).toLocaleString("id-ID")),
      escapeCsv(trx.category === "RECURRING" ? "Layanan Berkala" : trx.category),
      escapeCsv(trx.group_name || "-"),
      escapeCsv(trx.asset_name),
      escapeCsv(trx.detail || "-"),
      Number(trx.price || 0),
    ]);

    const csvLines = [
      headers.join(","),
      ...rows.map((r) => r.join(",")),
      `,,,,"TOTAL REALISASI",${Number(report.summary?.total || 0)}`,
    ];

    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `realisasi-keuangan-${filter.year}-${filter.month.padStart(
      2,
      "0"
    )}-${filter.scope}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: "Laporan Diekspor",
      description: "File CSV realisasi berhasil diunduh.",
      variant: "success",
    });
  };

  useEffect(() => {
    fetchBookYears();
  }, [fetchBookYears]);

  useEffect(() => {
    const controller = new AbortController();
    setInvoicePage(1);
    fetchInvoices(controller.signal);
    return () => controller.abort();
  }, [fetchInvoices, setInvoicePage]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Deposit & Realisasi"
        description="Pengajuan anggaran deposit operasional dan laporan realisasi pengeluaran."
        actions={
          <Button onClick={() => setNewInvOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buat Pengajuan Deposit
          </Button>
        }
      />

      <Tabs
        defaultValue={currentTab}
        onValueChange={onTabChange}
        className="w-full space-y-4"
      >
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="deposit">
            Pengajuan Deposit
          </TabsTrigger>
          <TabsTrigger value="realization">
            Laporan Realisasi
          </TabsTrigger>
          <TabsTrigger value="closing">
            Tutup Buku
          </TabsTrigger>
        </TabsList>

        <TabsContent value="deposit" className="mt-0">
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <CardTitle>Riwayat Pengajuan Dana</CardTitle>
                <CardDescription>
                  Daftar pengajuan deposit dan status pembayaran invoice.
                </CardDescription>
              </div>
              <BookYearSelect
                id="invoice-year"
                year={bookYear}
                years={bookYears}
                onChange={setBookYear}
              />
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-6">No. Invoice</TableHead>
                      <TableHead>Periode</TableHead>
                      <TableHead>Nominal</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Tanggal Dibuat</TableHead>
                      <TableHead className="text-right pr-6">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="p-0">
                          <EmptyState
                            icon={FileText}
                            title={`Belum ada pengajuan deposit tahun ${bookYear}`}
                            description="Buat pengajuan deposit baru untuk memulai."
                          />
                        </TableCell>
                      </TableRow>
                    ) : (
                      invPagination.paginatedItems.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell className="pl-6 font-mono text-xs font-semibold text-slate-900">
                            {inv.invoice_no}
                          </TableCell>
                          <TableCell className="font-medium text-slate-700">
                            {new Date(inv.period).toLocaleString("id-ID", {
                              month: "long",
                              year: "numeric",
                            })}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900 tabular-nums">
                            Rp {Number(inv.total_amount).toLocaleString("id-ID")}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={inv.status} />
                          </TableCell>
                          <TableCell className="text-xs text-slate-500 tabular-nums">
                            {new Date(inv.created_at).toLocaleDateString("id-ID")}
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            <div className="flex justify-end gap-2">
                              <Link href={`/finance/invoice/${inv.id}`}>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Lihat detail invoice ${inv.invoice_no}`}
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  Detail
                                </Button>
                              </Link>
                              {inv.status === "UNPAID" && (
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                  onClick={() => setConfirmPayInvoice(inv)}
                                >
                                  Tandai Lunas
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
                currentPage={invPagination.currentPage}
                totalPages={invPagination.totalPages}
                totalItems={invPagination.totalItems}
                pageSize={invPagination.pageSize}
                onPageChange={invPagination.setPage}
                onPageSizeChange={invPagination.setPageSize}
                itemLabel="invoice"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="realization" className="mt-0 space-y-6">
          <Card>
            <CardContent className="p-4 flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 max-w-2xl">
                <div className="space-y-1.5">
                  <Label htmlFor="report-month">Bulan</Label>
                  <select
                    id="report-month"
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    value={filter.month}
                    onChange={(e) => {
                      setFilter({ ...filter, month: e.target.value });
                      realizationPagination.setPage(1);
                    }}
                  >
                    {[...Array(12)].map((_, i) => (
                      <option key={i + 1} value={String(i + 1)}>
                        {new Date(2024, i).toLocaleString("id-ID", {
                          month: "long",
                        })}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="report-year">Tahun</Label>
                  <input
                    id="report-year"
                    type="number"
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    value={filter.year}
                    onChange={(e) => {
                      setFilter({ ...filter, year: e.target.value });
                      realizationPagination.setPage(1);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="report-scope">Cakupan</Label>
                  <select
                    id="report-scope"
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    value={filter.scope}
                    onChange={(e) => {
                      setFilter({ ...filter, scope: e.target.value });
                      realizationPagination.setPage(1);
                    }}
                  >
                    <option value="all">Semua</option>
                    <option value="onlimo">ONLIMO</option>
                    <option value="recurring">Layanan Berkala</option>
                  </select>
                </div>
              </div>

              <Button
                variant="outline"
                onClick={handleExportCsv}
                disabled={!report || !report.details?.length}
              >
                Export Report (CSV)
              </Button>
            </CardContent>
          </Card>

          {report && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Realisasi PLN"
                value={`Rp ${Number(report.summary.pln || 0).toLocaleString(
                  "id-ID"
                )}`}
                subtitle="Pengeluaran transaksi token listrik"
                icon={Zap}
              />
              <StatCard
                title="Total Realisasi Orbit"
                value={`Rp ${Number(report.summary.orbit || 0).toLocaleString(
                  "id-ID"
                )}`}
                subtitle="Pengeluaran paket data internet"
                icon={Wifi}
              />
              <StatCard
                title="Total Realisasi Layanan Berkala"
                value={`Rp ${Number(
                  report.summary.recurring || 0
                ).toLocaleString("id-ID")}`}
                subtitle="Pengeluaran layanan berkala non-Onlimo"
                icon={Repeat}
                tone="success"
              />
              <StatCard
                title="Grand Total Realisasi"
                value={`Rp ${Number(report.summary.total || 0).toLocaleString(
                  "id-ID"
                )}`}
                subtitle="Total pengeluaran berhasil periode ini"
                icon={CreditCard}
                tone="primary"
              />
            </div>
          )}

          <Card className="overflow-hidden">
            <CardHeader className="border-b border-slate-100">
              <CardTitle>Detail Transaksi Realisasi</CardTitle>
              <CardDescription>
                Rincian transaksi berhasil pada periode bulan terpilih.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-6">Waktu</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Nama Aset</TableHead>
                      <TableHead>SN / Ref Info</TableHead>
                      <TableHead className="text-right pr-6">
                        Biaya (HPP)
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!report || report.details.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="p-0">
                          <EmptyState
                            icon={FileText}
                            title="Tidak ada transaksi di periode ini"
                            description="Pilih bulan dan tahun lain untuk melihat realisasi."
                          />
                        </TableCell>
                      </TableRow>
                    ) : (
                      realizationPagination.paginatedItems.map(
                        (trx: ReportDetailRow, i: number) => (
                          <TableRow key={`${trx.created_at}-${trx.asset_name}-${i}`}>
                          <TableCell className="pl-6 text-xs text-slate-500 tabular-nums">
                            {new Date(trx.created_at).toLocaleString("id-ID")}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                trx.category === "PLN"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : trx.category === "RECURRING"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-blue-50 text-blue-700 border-blue-200"
                              )}
                            >
                              {trx.category === "RECURRING"
                                ? "Layanan Berkala"
                                : trx.category}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            <div>{trx.asset_name}</div>
                            {trx.group_name && (
                              <p className="text-xs font-normal text-slate-500">
                                {trx.group_name}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-600 max-w-[240px] truncate">
                            {trx.detail || "-"}
                          </TableCell>
                          <TableCell className="text-right pr-6 font-semibold text-emerald-700 tabular-nums">
                            Rp {Number(trx.price).toLocaleString("id-ID")}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <TablePagination
                currentPage={realizationPagination.currentPage}
                totalPages={realizationPagination.totalPages}
                totalItems={realizationPagination.totalItems}
                pageSize={realizationPagination.pageSize}
                onPageChange={realizationPagination.setPage}
                onPageSizeChange={realizationPagination.setPageSize}
                pageSizeOptions={[15, 30, 50, 100]}
                itemLabel="transaksi"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="closing" className="mt-0">
          <BookClosingPanel
            year={bookYear}
            years={bookYears}
            isAdmin={isAdmin}
            onYearChange={setBookYear}
          />
        </TabsContent>
      </Tabs>

      <NewInvoiceDialog
        open={newInvOpen}
        onOpenChange={setNewInvOpen}
        onSuccess={(invoice) => {
          // Tampilkan tahun buku tempat pengajuan baru ini masuk
          const invoiceYear = Number(invoice.invoice_no.slice(4, 8));
          if (invoiceYear === bookYear) fetchInvoices();
          else setBookYear(invoiceYear);
          fetchBookYears();
          toast({
            title: "Invoice Dibuat",
            description: "Pengajuan deposit baru berhasil disimpan.",
            variant: "success",
          });
        }}
      />

      <ConfirmDialog
        open={!!confirmPayInvoice}
        onOpenChange={(open) => !open && setConfirmPayInvoice(null)}
        title="Konfirmasi Pembayaran Invoice"
        description={
          confirmPayInvoice
            ? `Tandai invoice ${confirmPayInvoice.invoice_no} senilai Rp ${Number(
                confirmPayInvoice.total_amount
              ).toLocaleString("id-ID")} sebagai LUNAS?`
            : undefined
        }
        confirmLabel="Ya, Tandai Lunas"
        loading={updatingStatus}
        onConfirm={handleConfirmPaid}
      />
    </div>
  );
}

export default function FinancePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <FinancePageContent />
    </Suspense>
  );
}
