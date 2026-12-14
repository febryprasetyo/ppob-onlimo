"use client";

import { useState, useRef } from "react";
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
import {
  Zap,
  Wifi,
  CheckCircle2,
  XCircle,
  Copy,
  Loader2,
  Info,
  Bug,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Clock,
  AlertTriangle,
  RefreshCw,
  Download,
  Eye,
  PlayCircle,
  PauseCircle,
  ListRestart,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { toPng } from "html-to-image";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Asset {
  id: number;
  nama_stasiun: string;
  meter_number?: string;
  phone_number?: string;
  operator_wa: string;
  default_sku?: string | null;
  last_trx_status?: string | null;
  last_trx_at?: string | null;
}

interface AssetTableProps {
  assets: Asset[];
  type: "PLN" | "ORBIT";
  onSuccess?: () => void;
}

export function AssetTable({ assets, type }: AssetTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const pagination = usePagination(assets, 10);
  const [loading, setLoading] = useState<number | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [openDialog, setOpenDialog] = useState<number | null>(null);
  const [showDebug, setShowDebug] = useState(false);

  const receiptRef = useRef<HTMLDivElement>(null);

  // Bulk Transaction States
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkInterval, setBulkInterval] = useState(10);
  const [bulkSkuOverride, setBulkSkuOverride] = useState<string>("default");
  const [bulkStatus, setBulkStatus] = useState<
    "idle" | "running" | "paused" | "completed"
  >("idle");
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkResults, setBulkResults] = useState<
    Record<
      number,
      { status: "pending" | "success" | "failed"; message: string }
    >
  >({});
  const [currentProcessingId, setCurrentProcessingId] = useState<number | null>(
    null
  );
  const [isPaused, setIsPaused] = useState(false);
  const pausedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Stats for result modal
  const [resultModal, setResultModal] = useState<{
    open: boolean;
    status: "success" | "pending" | "failed";
    title: string;
    message: string;
    sn?: string;
    ref_id?: string;
    price?: number;
    raw_response?: any;
    station_name?: string;
    customer_no?: string;
  }>({
    open: false,
    status: "success",
    title: "",
    message: "",
  });

  const handleAction = async (assetId: number, sku: string, asset: Asset) => {
    setLoading(assetId);
    setShowDebug(false);
    const endpoint = type === "PLN" ? "/api/trx/pln" : "/api/trx/orbit";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset_id: assetId, sku }),
      });
      const json = await res.json();

      if (json.success) {
        setOpenDialog(null);
        handleTransactionResponse(
          json,
          asset.nama_stasiun,
          type === "PLN" ? asset.meter_number : asset.phone_number
        );
        router.refresh();
      } else {
        setResultModal({
          open: true,
          status: "failed",
          title: "Gagal Mengirim",
          message:
            json.error || "Terjadi kesalahan saat menghubungi server.",
          raw_response: json,
          station_name: asset.nama_stasiun,
        });
      }
    } catch {
      setResultModal({
        open: true,
        status: "failed",
        title: "Kesalahan Koneksi",
        message:
          "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.",
      });
    } finally {
      setLoading(null);
    }
  };

  const handleTransactionResponse = (
    json: any,
    stationName: string,
    customerNo?: string
  ) => {
    const data = json.data || {};
    let status: "success" | "pending" | "failed" = "failed";
    let title = "Transaksi Gagal";

    if (data.rc === "00") {
      status = "success";
      title = "Transaksi Berhasil";
    } else if (data.rc === "03") {
      status = "pending";
      title = "Transaksi Diproses";
    } else if (data.rc) {
      status = "failed";
      title = "Transaksi Ditolak Supplier";
    } else if (data.status === "Sukses" || data.status === "Success") {
      status = "success";
      title = "Transaksi Berhasil";
    } else if (data.status === "Pending" || data.status === "Proses") {
      status = "pending";
      title = "Transaksi Diproses";
    } else {
      status = "failed";
      title = "Transaksi Gagal";
    }

    setResultModal({
      open: true,
      status,
      title,
      message:
        data.message ||
        (status === "success"
          ? "Token berhasil diterbitkan."
          : "Tunggu sebentar, provider sedang memproses."),
      sn: data.sn,
      ref_id: json.ref_id,
      price: data.price,
      raw_response: json,
      station_name: stationName,
      customer_no: customerNo,
    });
  };

  const handleCheckStatus = async () => {
    if (!resultModal.ref_id) return;
    setCheckingStatus(true);
    try {
      const res = await fetch(
        `/api/trx/check-status?ref_id=${resultModal.ref_id}&type=${type}`
      );
      const json = await res.json();
      if (json.success) {
        const data = json.data || {};
        let newStatus = resultModal.status;

        if (
          data.rc === "00" ||
          data.status === "Sukses" ||
          data.status === "Success"
        ) {
          newStatus = "success";
        } else if (data.rc === "03" || data.status === "Pending") {
          newStatus = "pending";
        } else {
          newStatus = "failed";
        }

        if (newStatus !== resultModal.status) {
          handleTransactionResponse(
            json,
            resultModal.station_name || "",
            resultModal.customer_no
          );
        } else {
          toast({
            title: "Status Belum Berubah",
            description: "Transaksi masih dalam status yang sama di supplier.",
            variant: "info",
          });
        }
      }
    } catch {
      toast({
        title: "Gagal Memeriksa Status",
        description: "Terjadi kesalahan saat menghubungi server.",
        variant: "error",
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleViewLastStatus = async (asset: Asset) => {
    setLoading(asset.id);
    try {
      const res = await fetch(
        `/api/trx/check-status?type=${type}&asset_id=${asset.id}`
      );
      const json = await res.json();

      if (json.success) {
        handleTransactionResponse(
          json,
          asset.nama_stasiun,
          type === "PLN" ? asset.meter_number : asset.phone_number
        );
      } else {
        toast({
          title:
            res.status === 404
              ? "Riwayat Tidak Ditemukan"
              : "Gagal Memuat Transaksi",
          description:
            res.status === 404
              ? `Belum ada riwayat transaksi untuk stasiun ${asset.nama_stasiun}.`
              : json.error || "Gagal memuat data transaksi.",
          variant: res.status === 404 ? "info" : "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Gagal memuat data transaksi terakhir.",
        variant: "error",
      });
    } finally {
      setLoading(null);
    }
  };

  const downloadReceipt = async () => {
    if (receiptRef.current === null) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        backgroundColor: "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `Struk-${resultModal.ref_id || "transaksi"}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      toast({
        title: "Gagal Mengunduh Struk",
        description: "Tidak dapat membuat gambar struk.",
        variant: "error",
      });
    } finally {
      setDownloading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Berhasil Disalin",
      description: "Data telah disalin ke clipboard.",
      variant: "success",
    });
  };

  const plnProducts = [
    { name: "PLN 20.000", sku: "pln20" },
    { name: "PLN 50.000", sku: "pln50" },
    { name: "PLN 100.000", sku: "pln100" },
    { name: "PLN 200.000", sku: "pln200" },
  ];

  const orbitProducts = [{ name: "Orbit 20GB", sku: "orbit20" }];
  const xlProducts = [{ name: "XL 15GB", sku: "xl15" }];

  const getProductsForAsset = (
    asset: Asset
  ): Array<{ name: string; sku: string; isDefault?: boolean }> => {
    if (type === "PLN") {
      const defaultSku = (asset.default_sku || "pln100").trim();
      const defaultFound = plnProducts.find(
        (p) => p.sku.toLowerCase() === defaultSku.toLowerCase()
      );
      const defaultProduct = defaultFound
        ? { ...defaultFound, isDefault: true }
        : { name: defaultSku.toUpperCase(), sku: defaultSku, isDefault: true };

      const products: Array<{ name: string; sku: string; isDefault?: boolean }> =
        [defaultProduct];

      if (defaultProduct.sku.toLowerCase() !== "pln50") {
        products.push({ name: "PLN 50.000", sku: "pln50", isDefault: false });
      }

      return products;
    }

    let candidates = orbitProducts;
    if (asset.default_sku && asset.default_sku.toLowerCase().includes("xl")) {
      candidates = xlProducts;
    }

    if (asset.default_sku) {
      const allKnown = [...orbitProducts, ...xlProducts];
      const found = allKnown.find((p) => p.sku === asset.default_sku);

      if (found) {
        return [found];
      }
      return [
        { name: asset.default_sku.toUpperCase(), sku: asset.default_sku },
      ];
    }

    return candidates;
  };

  const getModalTheme = () => {
    switch (resultModal.status) {
      case "success":
        return {
          bannerBg: "bg-emerald-50 border-emerald-200 text-emerald-900",
          icon: (
            <CheckCircle2
              className="h-6 w-6 text-emerald-600"
              aria-hidden="true"
            />
          ),
        };
      case "pending":
        return {
          bannerBg: "bg-amber-50 border-amber-200 text-amber-900",
          icon: (
            <Clock
              className="h-6 w-6 text-amber-600 animate-pulse"
              aria-hidden="true"
            />
          ),
        };
      case "failed":
        return {
          bannerBg: "bg-rose-50 border-rose-200 text-rose-900",
          icon: (
            <XCircle className="h-6 w-6 text-rose-600" aria-hidden="true" />
          ),
        };
      default:
        return {
          bannerBg: "bg-slate-50 border-slate-200 text-slate-900",
          icon: <Info className="h-6 w-6 text-slate-600" aria-hidden="true" />,
        };
    }
  };

  const theme = getModalTheme();

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(assets.map((a) => a.id));
    } else {
      setSelectedIds([]);
    }
  };

  const startBulkTransaction = async () => {
    setBulkStatus("running");
    setBulkResults({});
    setBulkProgress(0);
    setIsPaused(false);
    pausedRef.current = false;
    abortControllerRef.current = new AbortController();

    const assetsToProcess = assets.filter((a) => selectedIds.includes(a.id));

    for (let i = 0; i < assetsToProcess.length; i++) {
      if (pausedRef.current) {
        setBulkStatus("paused");
        while (pausedRef.current) {
          await new Promise((r) => setTimeout(r, 500));
        }
        setBulkStatus("running");
      }

      const asset = assetsToProcess[i];
      setBulkProgress(i);
      setCurrentProcessingId(asset.id);

      setBulkResults((prev) => ({
        ...prev,
        [asset.id]: { status: "pending", message: "Sedang diproses..." },
      }));

      try {
        const sku =
          type === "PLN" && bulkSkuOverride !== "default"
            ? bulkSkuOverride
            : asset.default_sku || (type === "PLN" ? "pln100" : "orbit20");
        const endpoint = type === "PLN" ? "/api/trx/pln" : "/api/trx/orbit";

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ asset_id: asset.id, sku }),
          signal: abortControllerRef.current?.signal,
        });
        const json = await res.json();

        if (json.success) {
          const data = json.data || {};
          let status: "success" | "pending" | "failed" = "failed";
          if (data.rc === "00") status = "success";
          else if (data.rc === "03") status = "pending";

          setBulkResults((prev) => ({
            ...prev,
            [asset.id]: {
              status,
              message:
                data.message || (status === "success" ? "Berhasil" : "Diproses"),
            },
          }));
        } else {
          setBulkResults((prev) => ({
            ...prev,
            [asset.id]: {
              status: "failed",
              message: json.error || "Gagal",
            },
          }));
        }
      } catch (error: any) {
        if (error.name === "AbortError") break;
        setBulkResults((prev) => ({
          ...prev,
          [asset.id]: { status: "failed", message: "Kesalahan koneksi" },
        }));
      }

      if (i < assetsToProcess.length - 1) {
        let countdown = bulkInterval;
        while (countdown > 0) {
          if (pausedRef.current) {
            setBulkStatus("paused");
            while (pausedRef.current) {
              await new Promise((r) => setTimeout(r, 500));
            }
            setBulkStatus("running");
          }

          setBulkResults((prev) => ({
            ...prev,
            [asset.id]: {
              ...prev[asset.id],
              message: `${prev[asset.id]?.message || "Selesai"} (Jeda ${countdown}d)`,
            },
          }));

          await new Promise((r) => setTimeout(r, 1000));
          countdown--;
        }
      }
    }

    setBulkStatus("completed");
    setCurrentProcessingId(null);
    router.refresh();
  };

  const stopBulkTransaction = () => {
    abortControllerRef.current?.abort();
    pausedRef.current = false;
    setIsPaused(false);
    setBulkStatus("idle");
    setCurrentProcessingId(null);
  };

  return (
    <div>
      {/* Bulk Selection Control Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
          <div className="flex items-center gap-3">
            <Badge className="bg-blue-600 text-white border-transparent tabular-nums">
              {selectedIds.length} terpilih
            </Badge>
            <span className="text-sm font-medium text-slate-200">
              Mode transaksi massal siap dijalankan
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Batalkan Pilihan
            </Button>

            <Dialog
              open={isBulkOpen}
              onOpenChange={(open) => {
                setIsBulkOpen(open);
                if (!open && (bulkStatus === "idle" || bulkStatus === "completed")) {
                  setBulkSkuOverride("default");
                }
              }}
            >
              <DialogTrigger asChild>
                <Button size="sm">
                  <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  Mulai Transaksi Massal
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl p-0 overflow-hidden">
                <DialogHeader className="border-b border-slate-100 px-6 py-4">
                  <DialogTitle className="flex items-center gap-2">
                    <ListRestart className="h-5 w-5 text-blue-600" aria-hidden="true" />
                    Transaksi Massal ({type})
                  </DialogTitle>
                  <DialogDescription>
                    Atur jeda antar pengiriman dan pantau progres antrian stasiun.
                  </DialogDescription>
                </DialogHeader>

                <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
                  <div
                    className={cn(
                      "grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4",
                      type === "PLN" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"
                    )}
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="bulk_interval">Interval Jeda (Detik)</Label>
                      <Input
                        id="bulk_interval"
                        type="number"
                        min={0}
                        value={bulkInterval}
                        onChange={(e) =>
                          setBulkInterval(parseInt(e.target.value, 10) || 0)
                        }
                      />
                    </div>
                    {type === "PLN" && (
                      <div className="space-y-1.5">
                        <Label htmlFor="bulk_sku_override">SKU Token</Label>
                        <select
                          id="bulk_sku_override"
                          disabled={
                            bulkStatus === "running" || bulkStatus === "paused"
                          }
                          value={bulkSkuOverride}
                          onChange={(e) => setBulkSkuOverride(e.target.value)}
                          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="default">Sesuai SKU Default Aset</option>
                          <option value="pln50">PLN 50.000 (pln50)</option>
                        </select>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label>Total Antrian</Label>
                      <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 tabular-nums">
                        {selectedIds.length} Stasiun
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Status Antrian
                      </span>
                      {bulkStatus === "running" && (
                        <span className="text-xs font-medium text-blue-600 tabular-nums">
                          Memproses {bulkProgress + 1} dari {selectedIds.length}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {assets
                        .filter((a) => selectedIds.includes(a.id))
                        .map((asset, idx) => {
                          const result = bulkResults[asset.id];
                          const isCurrent = currentProcessingId === asset.id;

                          return (
                            <div
                              key={asset.id}
                              className={cn(
                                "flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors",
                                isCurrent
                                  ? "border-blue-300 bg-blue-50/50"
                                  : "border-slate-200 bg-white"
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-700 tabular-nums">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-slate-900">
                                    {asset.nama_stasiun}
                                  </p>
                                  <p className="font-mono text-xs text-slate-500">
                                    {type === "PLN"
                                      ? `${asset.meter_number} • SKU: ${
                                          bulkSkuOverride !== "default"
                                            ? bulkSkuOverride
                                            : asset.default_sku || "pln100"
                                        }`
                                      : asset.phone_number}
                                  </p>
                                </div>
                              </div>

                              <StatusBadge
                                status={
                                  result?.status
                                    ? result.status.toUpperCase()
                                    : isCurrent
                                    ? "PENDING"
                                    : "UNINITIALIZED"
                                }
                                label={result?.message || "Menunggu"}
                              />
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>

                <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4">
                  {bulkStatus === "idle" || bulkStatus === "completed" ? (
                    <Button
                      onClick={startBulkTransaction}
                      className="w-full sm:w-auto"
                    >
                      {bulkStatus === "completed"
                        ? "Jalankan Ulang"
                        : "Eksekusi Antrian"}
                    </Button>
                  ) : (
                    <div className="flex w-full gap-2">
                      <Button
                        onClick={() => {
                          const next = !isPaused;
                          pausedRef.current = next;
                          setIsPaused(next);
                        }}
                        variant="outline"
                        className="flex-1"
                      >
                        {isPaused ? (
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <PauseCircle className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isPaused ? "Lanjutkan" : "Jeda"}
                      </Button>
                      <Button
                        onClick={stopBulkTransaction}
                        variant="destructive"
                      >
                        Berhenti
                      </Button>
                    </div>
                  )}
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12 pl-6">
                <Checkbox
                  aria-label="Pilih semua stasiun"
                  checked={
                    selectedIds.length === assets.length && assets.length > 0
                  }
                  onCheckedChange={(checked) => handleSelectAll(!!checked)}
                />
              </TableHead>
              <TableHead>Nama Stasiun</TableHead>
              <TableHead>
                {type === "PLN" ? "ID Meter / PLN" : "Nomor Orbit / HP"}
              </TableHead>
              <TableHead className="text-center">Status Bulan Ini</TableHead>
              <TableHead className="text-right pr-6">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.length > 0 ? (
              pagination.paginatedItems.map((asset) => (
                <TableRow
                  key={asset.id}
                  data-state={
                    selectedIds.includes(asset.id) ? "selected" : undefined
                  }
                >
                  <TableCell className="pl-6">
                    <Checkbox
                      aria-label={`Pilih ${asset.nama_stasiun}`}
                      checked={selectedIds.includes(asset.id)}
                      onCheckedChange={() => handleToggleSelect(asset.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold text-slate-900">
                      {asset.nama_stasiun}
                    </p>
                    <p className="text-xs text-slate-500">
                      SKU: {asset.default_sku || (type === "PLN" ? "pln100" : "orbit20")}
                    </p>
                  </TableCell>
                  <TableCell>
                    <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">
                      {type === "PLN" ? (
                        <Zap className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                      ) : (
                        <Wifi className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      )}
                      <code className="font-mono text-xs font-medium text-slate-800">
                        {type === "PLN"
                          ? asset.meter_number
                          : asset.phone_number}
                      </code>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge
                      status={asset.last_trx_status || "UNINITIALIZED"}
                    />
                  </TableCell>
                  <TableCell className="text-right pr-6">
                    <div className="flex justify-end gap-2">
                      {type === "PLN" && asset.last_trx_status && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewLastStatus(asset)}
                          disabled={loading === asset.id}
                        >
                          {loading === asset.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Status
                        </Button>
                      )}

                      <Dialog
                        open={openDialog === asset.id}
                        onOpenChange={(open) =>
                          setOpenDialog(open ? asset.id : null)
                        }
                      >
                        <DialogTrigger asChild>
                          <Button size="sm">
                            {loading === asset.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : type === "PLN" ? (
                              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {type === "PLN"
                              ? "Topup Token"
                              : asset.default_sku?.includes("xl")
                              ? "Topup XL"
                              : "Topup Orbit"}
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                              {type === "PLN" ? (
                                <Zap className="h-5 w-5 text-amber-600" aria-hidden="true" />
                              ) : (
                                <Wifi className="h-5 w-5 text-blue-600" aria-hidden="true" />
                              )}
                              Pilih Produk
                            </DialogTitle>
                            <DialogDescription>
                              Pilih nominal pengisian untuk{" "}
                              <strong className="text-slate-900">
                                {asset.nama_stasiun}
                              </strong>
                              .
                            </DialogDescription>
                          </DialogHeader>

                          <div className="space-y-2.5 pt-2">
                            {getProductsForAsset(asset).map((p) => (
                              <button
                                key={p.sku}
                                type="button"
                                onClick={() =>
                                  handleAction(asset.id, p.sku, asset)
                                }
                                disabled={loading === asset.id}
                                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:border-blue-600 hover:bg-blue-50/40 disabled:opacity-50"
                              >
                                <div className="flex items-center gap-3">
                                  <div
                                    className={cn(
                                      "flex h-9 w-9 items-center justify-center rounded-lg",
                                      type === "PLN"
                                        ? "bg-amber-50 text-amber-600"
                                        : "bg-blue-50 text-blue-600"
                                    )}
                                    aria-hidden="true"
                                  >
                                    {type === "PLN" ? (
                                      <Zap className="h-4 w-4" />
                                    ) : (
                                      <Wifi className="h-4 w-4" />
                                    )}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {p.name}
                                      </p>
                                      {type === "PLN" && p.isDefault && (
                                        <Badge
                                          variant="secondary"
                                          className="text-[10px] px-1.5 py-0"
                                        >
                                          Default
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="font-mono text-xs text-slate-500">
                                      SKU: {p.sku}
                                    </p>
                                  </div>
                                </div>
                                {loading === asset.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                                )}
                              </button>
                            ))}
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="p-0">
                  <EmptyState
                    title="Belum ada stasiun terdaftar"
                    description="Tambahkan aset stasiun melalui halaman Manajemen Aset."
                  />
                </TableCell>
              </TableRow>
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
        itemLabel="stasiun"
      />

      {/* Result Modal */}
      <Dialog
        open={resultModal.open}
        onOpenChange={(open) => setResultModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[92vh] flex flex-col">
          <div className="flex-1 overflow-y-auto">
            <div ref={receiptRef} className="theme-light bg-white p-6 space-y-5">
              <div
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-4",
                  theme.bannerBg
                )}
              >
                {theme.icon}
                <div className="min-w-0">
                  <DialogTitle className="text-base font-bold text-current">
                    {resultModal.title}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-current/80 mt-0.5">
                    {resultModal.station_name}
                  </DialogDescription>
                </div>
              </div>

              {type === "PLN" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center space-y-2">
                  <span className="text-xs font-medium text-slate-500">
                    Nomor Token Listrik
                  </span>

                  {(() => {
                    let tokenCode = resultModal.sn || "-";
                    if (
                      resultModal.status === "success" &&
                      resultModal.sn &&
                      resultModal.sn.includes("/")
                    ) {
                      tokenCode = resultModal.sn.split("/")[0].trim();
                    }

                    return resultModal.status === "success" && tokenCode ? (
                      <button
                        type="button"
                        onClick={() =>
                          tokenCode !== "-" && copyToClipboard(tokenCode)
                        }
                        className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 hover:border-blue-400"
                      >
                        <span className="font-mono text-xl font-bold tracking-wider text-slate-900 break-all">
                          {tokenCode}
                        </span>
                        <Copy
                          className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600"
                          aria-hidden="true"
                        />
                      </button>
                    ) : resultModal.status === "pending" ? (
                      <div className="flex items-center justify-center gap-2 py-2 text-amber-700 text-sm font-medium">
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Menunggu konfirmasi supplier...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2 py-2 text-rose-700 text-sm font-medium">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        <span>Gagal mendapatkan token</span>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 text-sm">
                {(() => {
                  if (
                    type === "PLN" &&
                    resultModal.status === "success" &&
                    resultModal.sn &&
                    resultModal.sn.includes("/")
                  ) {
                    const parts = resultModal.sn.split("/");
                    const customerName = parts[1]?.trim();
                    let segmentPower = parts[2]?.trim();
                    if (segmentPower && segmentPower.includes("/")) {
                      segmentPower = segmentPower.replace(/\//g, " / ");
                    }
                    const kwh = parts[3]?.trim();

                    return (
                      <>
                        {customerName && (
                          <div className="flex justify-between py-2.5 gap-4">
                            <span className="text-slate-500">Nama Pelanggan</span>
                            <span className="font-medium text-slate-900 text-right">
                              {customerName}
                            </span>
                          </div>
                        )}
                        {segmentPower && (
                          <div className="flex justify-between py-2.5 gap-4">
                            <span className="text-slate-500">Tarif / Daya</span>
                            <span className="font-medium text-slate-900">
                              {segmentPower}
                            </span>
                          </div>
                        )}
                        {kwh && (
                          <div className="flex justify-between py-2.5 gap-4">
                            <span className="text-slate-500">Jumlah kWh</span>
                            <span className="font-medium text-slate-900 tabular-nums">
                              {kwh}
                            </span>
                          </div>
                        )}
                      </>
                    );
                  }
                  return null;
                })()}

                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">ID Pelanggan</span>
                  <span className="font-mono font-medium text-slate-900">
                    {resultModal.customer_no || "-"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Ref Sistem</span>
                  <span className="font-mono text-xs text-slate-600">
                    {resultModal.ref_id || "-"}
                  </span>
                </div>
                {type === "ORBIT" && resultModal.sn && (
                  <div className="flex justify-between py-2.5 gap-4">
                    <span className="text-slate-500">Serial Number</span>
                    <span className="font-mono text-xs font-medium text-slate-900">
                      {resultModal.sn}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Total Bayar</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    Rp {resultModal.price?.toLocaleString("id-ID") || "0"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Keterangan</span>
                  <span className="text-right text-xs text-slate-600">
                    {resultModal.message}
                  </span>
                </div>
              </div>
            </div>

            {resultModal.raw_response && (
              <div className="px-6 pb-4">
                <button
                  type="button"
                  onClick={() => setShowDebug(!showDebug)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                    Response Log Server
                  </span>
                  {showDebug ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                {showDebug && (
                  <div className="mt-2 rounded-lg bg-slate-900 p-3 overflow-x-auto">
                    <pre className="text-xs text-emerald-400 font-mono whitespace-pre">
                      {JSON.stringify(resultModal.raw_response, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4 flex-wrap">
            {resultModal.status === "pending" && (
              <Button
                variant="outline"
                onClick={handleCheckStatus}
                disabled={checkingStatus}
              >
                {checkingStatus ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                Cek Status
              </Button>
            )}

            {resultModal.status === "success" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    const text = `ID Pelanggan: ${resultModal.customer_no}\nToken/SN: ${resultModal.sn}\nWaktu: ${new Date().toLocaleString("id-ID")}`;
                    copyToClipboard(text);
                  }}
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Salin
                </Button>
                <Button onClick={downloadReceipt} disabled={downloading}>
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  Unduh Struk
                </Button>
              </>
            )}

            <Button
              variant="secondary"
              onClick={() =>
                setResultModal((prev) => ({ ...prev, open: false }))
              }
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
