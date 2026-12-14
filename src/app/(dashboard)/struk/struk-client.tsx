"use client";

import { useRef, useState, useEffect } from "react";
import { Receipt, Download, Loader2, Search, Zap, Wifi, Printer, Edit3, CalendarRange, CalendarClock } from "lucide-react";
import { toPng } from "html-to-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { useToast } from "@/components/ui/toast";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  ReportSummaryTable,
  EditableSummaryDraft,
  buildSummaryDraft,
} from "./components/ReportSummaryTable";
import { ReceiptGrid } from "./components/ReceiptGrid";
import { MonthlyRecapView } from "./components/MonthlyRecapView";
import {
  MonthlyRecapPrint,
  MonthlyRecapItem,
  EditableRecapDraft,
  buildRecapDraft,
} from "./components/MonthlyRecapPrint";
import { PrintPreviewEditDialog } from "./components/PrintPreviewEditDialog";
import {
  RecurringStrukSection,
  RecurringStrukItem,
  RecurringStrukGroup,
} from "./components/RecurringStrukSection";
import { handlePrintWithTitle } from "./utils/print-helper";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface AssetData {
  id: number;
  nama_stasiun: string;
  meter_number?: string;
  phone_number?: string;
  provinsi?: string;
  kabupaten?: string;
  detail_lokasi?: string;
  keterangan?: string;
}

interface TrxData {
  ref_id: string;
  nama_stasiun: string;
  meter_number?: string;
  phone_number?: string;
  sku: string;
  price: number;
  status: string;
  token_sn?: string;
  wa_sent_at?: string | null;
  created_at: string;
  message?: string;
  raw_response?: unknown;
  provinsi?: string;
  kabupaten?: string;
  detail_lokasi?: string;
  keterangan?: string;
  asset_id: number;
}

interface StrukClientProps {
  dataPln: TrxData[];
  dataOrbit: TrxData[];
  assetsPln: AssetData[];
  assetsOrbit: AssetData[];
  dataRecurring?: RecurringStrukItem[];
  recurringGroups?: RecurringStrukGroup[];
}

export function StrukClient({
  dataPln,
  dataOrbit,
  assetsPln,
  assetsOrbit,
  dataRecurring = [],
  recurringGroups = [],
}: StrukClientProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"pln" | "orbit" | "recurring">("pln");
  const klhkTab: "pln" | "orbit" = activeTab === "orbit" ? "orbit" : "pln";
  const [localDataPln, setLocalDataPln] = useState<TrxData[]>(dataPln);
  const [localDataOrbit, setLocalDataOrbit] = useState<TrxData[]>(dataOrbit);
  const [localAssetsPln, setLocalAssetsPln] = useState<AssetData[]>(assetsPln || []);
  const [localAssetsOrbit, setLocalAssetsOrbit] = useState<AssetData[]>(assetsOrbit || []);

  useEffect(() => {
    setLocalDataPln(dataPln);
  }, [dataPln]);

  useEffect(() => {
    setLocalDataOrbit(dataOrbit);
  }, [dataOrbit]);

  useEffect(() => {
    setLocalAssetsPln(assetsPln || []);
  }, [assetsPln]);

  useEffect(() => {
    setLocalAssetsOrbit(assetsOrbit || []);
  }, [assetsOrbit]);

  const data = activeTab === "pln" ? localDataPln : localDataOrbit;
  const activeAssets = activeTab === "pln" ? localAssetsPln : localAssetsOrbit;

  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [selectedTrx, setSelectedTrx] = useState<TrxData | null>(null);
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("all");
  const [keteranganInput, setKeteranganInput] = useState("");
  const [updatingKeterangan, setUpdatingKeterangan] = useState(false);
  const [viewMode, setViewMode] = useState<"single" | "recap">("single");
  const [printMode, setPrintMode] = useState<"all" | "table" | "receipts" | "recap">("all");
  const [recapPrintState, setRecapPrintState] = useState<{
    recapData: MonthlyRecapItem[];
    startMonthLabel: string;
    endMonthLabel: string;
    periodSubtitle?: string;
    categoryLabel: string;
    priceBasisLabel: string;
    grandTotalStations: number;
    grandTotalTrx: number;
    grandTotalPrice: number;
  } | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<{ [key: number]: string }>({});
  const [pendingPrintType, setPendingPrintType] = useState<"table" | "receipts" | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"table" | "recap">("table");
  const [editedSummaryDraft, setEditedSummaryDraft] = useState<EditableSummaryDraft | null>(null);
  const [editedRecapDraft, setEditedRecapDraft] = useState<EditableRecapDraft | null>(null);

  useEffect(() => {
    if (selectedTrx) {
      setKeteranganInput(selectedTrx.keterangan || "");
    } else {
      setKeteranganInput("");
    }
  }, [selectedTrx]);

  const availableMonths = Array.from(
    new Set(
      (activeTab === "pln" ? dataPln : dataOrbit).map((trx) => {
        const date = new Date(trx.created_at);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      })
    )
  ).sort().reverse();

  const formatMonthLabel = (monthYear: string) => {
    const [year, month] = monthYear.split("-");
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleString("id-ID", { month: "long", year: "numeric" });
  };

  const baseTrxs = (() => {
    if (monthFilter === "all") {
      return data.map((trx) => {
        const asset = activeAssets.find((a) => a.id === trx.asset_id);
        return {
          ...trx,
          provinsi: asset?.provinsi || trx.provinsi,
          kabupaten: asset?.kabupaten || trx.kabupaten,
          detail_lokasi: asset?.detail_lokasi || trx.detail_lokasi,
          keterangan: asset?.keterangan !== undefined ? asset.keterangan : trx.keterangan,
        };
      });
    }

    const monthTrxs = data.filter((trx) => {
      const trxDate = new Date(trx.created_at);
      const trxMonthYear = `${trxDate.getFullYear()}-${String(trxDate.getMonth() + 1).padStart(2, "0")}`;
      return trxMonthYear === monthFilter;
    });

    const result: TrxData[] = [];
    activeAssets.forEach((asset) => {
      const trxForAsset = monthTrxs.filter((t) => t.asset_id === asset.id);
      if (trxForAsset.length > 0) {
        trxForAsset.forEach((t) => {
          result.push({
            ...t,
            provinsi: asset.provinsi || t.provinsi,
            kabupaten: asset.kabupaten || t.kabupaten,
            detail_lokasi: asset.detail_lokasi || t.detail_lokasi,
            keterangan: asset.keterangan !== undefined ? asset.keterangan : t.keterangan,
          });
        });
      } else {
        result.push({
          ref_id: `placeholder-${activeTab}-${asset.id}-${monthFilter}`,
          nama_stasiun: asset.nama_stasiun,
          meter_number: asset.meter_number || "",
          phone_number: asset.phone_number || "",
          sku: "",
          price: 0,
          status: "SUCCESS",
          token_sn: "-",
          created_at: `${monthFilter}-01T00:00:00.000Z`,
          provinsi: asset.provinsi || "",
          kabupaten: asset.kabupaten || "",
          detail_lokasi: asset.detail_lokasi || "",
          keterangan: asset.keterangan || "",
          asset_id: asset.id,
        });
      }
    });

    return result;
  })();

  const filteredData = baseTrxs
    .filter((trx) => {
      const idNum = trx.meter_number || trx.phone_number || "";
      const matchesSearch =
        trx.nama_stasiun.toLowerCase().includes(search.toLowerCase()) ||
        idNum.includes(search);
      return matchesSearch;
    })
    .sort((a, b) => a.nama_stasiun.localeCompare(b.nama_stasiun));

  const listPagination = usePagination(filteredData, 10);
  const reviewPagination = usePagination(filteredData, 10);

  const handleDownload = async () => {
    if (receiptRef.current === null) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, { 
        cacheBust: true,
        backgroundColor: "#ffffff",
        style: {
          borderRadius: "0px"
        }
      });
      const link = document.createElement("a");
      let fileName = 'Struk-transaksi.png';
      if (selectedTrx) {
        const date = new Date(selectedTrx.created_at);
        const monthName = date.toLocaleString('id-ID', { month: 'long' }).toLowerCase();
        const safeStasiun = selectedTrx.nama_stasiun.replace(/[\\/:*?"<>|]/g, '');
        fileName = `struk-${safeStasiun}-${monthName}-${selectedTrx.ref_id}.png`;
      }
      link.download = fileName;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Download failed", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleUpdateKeterangan = async () => {
    if (!selectedTrx) return;
    setUpdatingKeterangan(true);
    try {
      const res = await fetch("/api/assets/update-keterangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: selectedTrx.asset_id,
          type: activeTab,
          keterangan: keteranganInput
        })
      });
      const json = await res.json();
      if (!json.success) {
        toast({
          title: "Gagal Memperbarui Keterangan",
          description: json.error || "Terjadi kesalahan saat menyimpan keterangan.",
          variant: "error",
        });
        return;
      }

      // Update local state to reflect the change immediately
      if (activeTab === "pln") {
        setLocalDataPln(prev => prev.map(t => 
          t.asset_id === selectedTrx.asset_id ? { ...t, keterangan: keteranganInput } : t
        ));
      } else {
        setLocalDataOrbit(prev => prev.map(t => 
          t.asset_id === selectedTrx.asset_id ? { ...t, keterangan: keteranganInput } : t
        ));
      }

      // Update selectedTrx too so the display updates
      setSelectedTrx(prev => prev ? { ...prev, keterangan: keteranganInput } : null);
      toast({
        title: "Keterangan Disimpan",
        description: `Keterangan untuk ${selectedTrx.nama_stasiun} berhasil diperbarui.`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Kesalahan Sistem",
        description: err instanceof Error ? err.message : "Gagal menyimpan keterangan.",
        variant: "error",
      });
    } finally {
      setUpdatingKeterangan(false);
    }
  };

  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const onTabChange = (val: string) => {
    setActiveTab(val as "pln" | "orbit" | "recurring");
    setSelectedTrx(null);
    setSearch("");
    setMonthFilter("all");
    listPagination.setPage(1);
  };

  // Receipt Details Computation
  let tokenCode = "-";
  let customerName = "-";
  let segmentPower = "-";
  let kwh = "-";
  let rpToken = 0;
  let adminFee = 0;
  let totalBayar = 0;
  let idLabel = "IDPEL";
  let idValue = "-";

  if (activeTab === "pln") {
    if (selectedTrx?.token_sn && selectedTrx.token_sn.includes("/")) {
      const parts = selectedTrx.token_sn.split("/");
      tokenCode = parts[0]?.trim() || "-";
      customerName = parts[1]?.trim() || "-";
      
      let sp = parts[2]?.trim();
      if (sp && sp.includes("/")) {
        sp = sp.replace(/\//g, " / ");
      }
      segmentPower = sp || "-";
      kwh = parts[3]?.trim() || "-";
      if (kwh !== "-" && !isNaN(Number(kwh))) {
        kwh = Number(kwh).toString();
      }
    } else if (selectedTrx?.token_sn) {
      tokenCode = selectedTrx.token_sn.trim();
    }

    if (selectedTrx?.sku) {
      const numMatch = selectedTrx.sku.match(/\d+/);
      if (numMatch) {
        rpToken = parseInt(numMatch[0]) * 1000;
      } else {
        rpToken = selectedTrx.price || 0;
      }
    }

    adminFee = 3500;
    totalBayar = rpToken + adminFee;
    idLabel = "IDPEL";
    idValue = selectedTrx?.meter_number || "-";
  } else {
    // Orbit logic
    adminFee = 1000;
    rpToken = selectedTrx?.price || 0;
    totalBayar = 101000;
    idLabel = "NO CUSTOMER";
    idValue = selectedTrx?.phone_number || "-";
  }

  // Determine Voucher name for orbit based on SKU or static fallback
  let voucherName = "Telkomsel Data Orbit 20 GB 90 Hari";
  if (selectedTrx?.sku === "ORBIT10") voucherName = "Telkomsel Data Orbit 10 GB 7 Hari";
  if (selectedTrx?.sku === "ORBIT30") voucherName = "Telkomsel Data Orbit 30 GB 30 Hari";
  if (selectedTrx?.sku === "ORBIT50") voucherName = "Telkomsel Data Orbit 50 GB 30 Hari";
  if (selectedTrx?.sku === "ORBIT100") voucherName = "Telkomsel Data Orbit 100 GB 30 Hari";

  // Helper to compute receipt details for a given transaction (reusable for grid & recap)
  const computeReceiptDetails = (trx: TrxData) => {
    let _tokenCode = "-";
    let _customerName = "-";
    let _segmentPower = "-";
    let _kwh = "-";
    let _rpToken = 0;
    let _adminFee = 0;
    let _totalBayar = 0;
    let _idLabel = "IDPEL";
    let _idValue = "-";

    // Strictly detect PLN vs Orbit per transaction
    const trxWithCategory = trx as TrxData & { category?: string };
    const isPln = trxWithCategory.category
      ? trxWithCategory.category === "pln"
      : (trx.sku && trx.sku.toLowerCase().startsWith("pln")) ||
        Boolean(trx.meter_number && !trx.phone_number) ||
        activeTab === "pln";

    if (isPln) {
      if (trx.token_sn && trx.token_sn.includes("/")) {
        const parts = trx.token_sn.split("/");
        _tokenCode = parts[0]?.trim() || "-";
        _customerName = parts[1]?.trim() || "-";
        let sp = parts[2]?.trim();
        if (sp && sp.includes("/")) sp = sp.replace(/\//g, " / ");
        _segmentPower = sp || "-";
        _kwh = parts[3]?.trim() || "-";
        if (_kwh !== "-" && !isNaN(Number(_kwh))) _kwh = Number(_kwh).toString();
      } else if (trx.token_sn) {
        _tokenCode = trx.token_sn.trim();
      }
      if (trx.sku) {
        const numMatch = trx.sku.match(/\d+/);
        if (numMatch) _rpToken = parseInt(numMatch[0]) * 1000;
        else _rpToken = trx.price || 0;
      } else {
        _rpToken = trx.price || 0;
      }
      _adminFee = 3500;
      _totalBayar = _rpToken + _adminFee;
      _idLabel = "IDPEL";
      _idValue = trx.meter_number || "-";
    } else {
      // Orbit transaction (Total Bayar struk resmi Rp 101.000)
      _adminFee = 1000;
      _rpToken = trx.price || 100000;
      _totalBayar = 101000;
      _idLabel = "NO CUSTOMER";
      _idValue = trx.phone_number || "-";
    }
    return { tokenCode: _tokenCode, customerName: _customerName, segmentPower: _segmentPower, kwh: _kwh, rpToken: _rpToken, adminFee: _adminFee, totalBayar: _totalBayar, idLabel: _idLabel, idValue: _idValue };
  };

  const handleOpenReview = (type: "table" | "receipts") => {
    const initialNotes: { [key: number]: string } = {};
    filteredData.forEach((trx) => {
      initialNotes[trx.asset_id] = trx.keterangan || "";
    });
    setReviewNotes(initialNotes);
    setPendingPrintType(type);
    reviewPagination.setPage(1);
    setIsReviewOpen(true);
  };

  const handleSaveAndPrint = async () => {
    setSavingNotes(true);
    try {
      const uniqueAssetIds = Array.from(new Set(filteredData.map((t) => t.asset_id)));
      
      for (const assetId of uniqueAssetIds) {
        const newNote = reviewNotes[assetId] ?? "";
        const currentTrx = filteredData.find((t) => t.asset_id === assetId);
        if (currentTrx && currentTrx.keterangan !== newNote) {
          const res = await fetch("/api/assets/update-keterangan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              asset_id: assetId,
              type: activeTab,
              keterangan: newNote,
            }),
          });
          const json = await res.json();
          if (!json.success) {
            console.error("Gagal update keterangan untuk asset_id:", assetId, json.error);
          }
        }
      }

      if (activeTab === "pln") {
        setLocalAssetsPln((prev) =>
          prev.map((a) => {
            const updatedNote = reviewNotes[a.id];
            return updatedNote !== undefined ? { ...a, keterangan: updatedNote } : a;
          })
        );
        setLocalDataPln((prev) =>
          prev.map((t) => {
            const updatedNote = reviewNotes[t.asset_id];
            return updatedNote !== undefined ? { ...t, keterangan: updatedNote } : t;
          })
        );
      } else {
        setLocalAssetsOrbit((prev) =>
          prev.map((a) => {
            const updatedNote = reviewNotes[a.id];
            return updatedNote !== undefined ? { ...a, keterangan: updatedNote } : a;
          })
        );
        setLocalDataOrbit((prev) =>
          prev.map((t) => {
            const updatedNote = reviewNotes[t.asset_id];
            return updatedNote !== undefined ? { ...t, keterangan: updatedNote } : t;
          })
        );
      }

      setIsReviewOpen(false);

      const category = activeTab === "pln" ? "PLN" : "Orbit";
      if (pendingPrintType === "table") {
        const updatedFilteredData = filteredData.map((t) => ({
          ...t,
          keterangan: reviewNotes[t.asset_id] !== undefined ? reviewNotes[t.asset_id] : t.keterangan,
        }));
        const draft = buildSummaryDraft({
          filteredData: updatedFilteredData,
          activeTab: klhkTab,
          reportMonthLabel,
          formatRupiah,
          computeReceiptDetails,
        });
        setEditedSummaryDraft(draft);
        setPreviewMode("table");
        setIsPreviewOpen(true);
      } else if (pendingPrintType === "receipts") {
        handlePrintWithTitle(
          "portrait",
          "receipts",
          category,
          monthFilter,
          () => setPrintMode("receipts"),
          () => setPrintMode("all")
        );
      }
    } catch (err) {
      console.error("Gagal menyimpan keterangan", err);
      toast({
        title: "Gagal Menyimpan Keterangan",
        description: "Terjadi kesalahan saat menyimpan catatan stasiun.",
        variant: "error",
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const handlePrintRecap = (recapProps: {
    recapData: MonthlyRecapItem[];
    startMonthLabel: string;
    endMonthLabel: string;
    periodSubtitle?: string;
    categoryLabel: string;
    priceBasisLabel: string;
    grandTotalStations: number;
    grandTotalTrx: number;
    grandTotalPrice: number;
  }) => {
    setRecapPrintState(recapProps);
    const draft = buildRecapDraft({
      recapData: recapProps.recapData,
      startMonthLabel: recapProps.startMonthLabel,
      endMonthLabel: recapProps.endMonthLabel,
      grandTotalStations: recapProps.grandTotalStations,
      grandTotalTrx: recapProps.grandTotalTrx,
      grandTotalPrice: recapProps.grandTotalPrice,
      formatRupiah,
    });
    setEditedRecapDraft(draft);
    setPreviewMode("recap");
    setIsPreviewOpen(true);
  };

  const handleResetPreviewDraft = () => {
    if (previewMode === "table") {
      setEditedSummaryDraft(
        buildSummaryDraft({
          filteredData,
          activeTab: klhkTab,
          reportMonthLabel,
          formatRupiah,
          computeReceiptDetails,
        })
      );
    } else if (recapPrintState) {
      setEditedRecapDraft(
        buildRecapDraft({
          recapData: recapPrintState.recapData,
          startMonthLabel: recapPrintState.startMonthLabel,
          endMonthLabel: recapPrintState.endMonthLabel,
          grandTotalStations: recapPrintState.grandTotalStations,
          grandTotalTrx: recapPrintState.grandTotalTrx,
          grandTotalPrice: recapPrintState.grandTotalPrice,
          formatRupiah,
        })
      );
    }
  };

  const handleExecutePreviewPrint = () => {
    // Temporarily close modal so Radix backdrop overlay (bg-black/50) is completely removed during print,
    // then automatically reopen in afterprint with all edits preserved.
    setIsPreviewOpen(false);

    if (previewMode === "table") {
      const category = activeTab === "pln" ? "PLN" : "Orbit";
      handlePrintWithTitle(
        "portrait",
        "table",
        category,
        monthFilter,
        () => setPrintMode("table"),
        () => {
          setPrintMode("all");
          setIsPreviewOpen(true);
        }
      );
    } else if (recapPrintState) {
      const catClean = recapPrintState.categoryLabel.replace(/[^a-zA-Z0-9]/g, "-");
      const monthClean = `${recapPrintState.startMonthLabel}-sd-${recapPrintState.endMonthLabel}`.replace(
        /[^a-zA-Z0-9]/g,
        "-"
      );
      handlePrintWithTitle(
        "portrait",
        "recap",
        catClean,
        monthClean,
        () => setPrintMode("recap"),
        () => {
          setPrintMode("all");
          setIsPreviewOpen(true);
        }
      );
    }
  };

  // Get the month label for the current filter
  const reportMonthLabel = monthFilter !== "all" ? formatMonthLabel(monthFilter) : "Semua Bulan";

  return (
    <div className="space-y-6 pb-8 print:space-y-0 print:pb-0 print:m-0 print:p-0">
      <div className="no-print">
        <PageHeader
          title="Cetak Struk"
          description={
            activeTab === "recurring"
              ? "Pratinjau, cetak grid struk, rekap ringkas, atau unduh PNG struk layanan berkala."
              : viewMode === "recap"
                ? "Rekapan pembelian struk per rentang bulan dan ekspor laporan."
                : "Pratinjau, cetak laporan tabel A4, atau unduh struk per transaksi."
          }
          actions={
            activeTab !== "recurring" ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg bg-slate-100 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setViewMode("single")}
                    className={cn(
                      "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors",
                      viewMode === "single"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                    Daftar &amp; Struk
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("recap")}
                    className={cn(
                      "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors",
                      viewMode === "recap"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                    Rekapan Bulanan
                  </button>
                </div>

                {viewMode === "single" && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => handleOpenReview("table")}
                      disabled={filteredData.length === 0}
                    >
                      <Printer className="h-4 w-4" aria-hidden="true" />
                      Cetak Tabel A4
                    </Button>
                    <Button
                      onClick={() => handleOpenReview("receipts")}
                      disabled={filteredData.length === 0}
                    >
                      <Printer className="h-4 w-4" aria-hidden="true" />
                      Cetak Struk A4
                    </Button>
                  </>
                )}
              </div>
            ) : undefined
          }
        />
      </div>

      {activeTab === "recurring" ? (
        <div className="space-y-4">
          <div className="no-print">
            <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
              <TabsList className="w-full sm:w-fit">
                <TabsTrigger value="pln">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  Listrik Prabayar
                </TabsTrigger>
                <TabsTrigger value="orbit">
                  <Wifi className="h-4 w-4" aria-hidden="true" />
                  Paket Data Orbit
                </TabsTrigger>
                <TabsTrigger value="recurring">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  Layanan Berkala
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <RecurringStrukSection data={dataRecurring} groups={recurringGroups} />
        </div>
      ) : viewMode === "recap" ? (
        <div className="no-print">
          <MonthlyRecapView
            initialCategory={klhkTab}
            dataPln={localDataPln.filter(
              (t) =>
                String(t.status || "").trim().toUpperCase() === "SUCCESS" &&
                Number(t.price) > 0 &&
                !String(t.ref_id || "").startsWith("placeholder-")
            )}
            dataOrbit={localDataOrbit.filter(
              (t) =>
                String(t.status || "").trim().toUpperCase() === "SUCCESS" &&
                Number(t.price) > 0 &&
                !String(t.ref_id || "").startsWith("placeholder-")
            )}
            computeReceiptDetails={computeReceiptDetails}
            formatRupiah={formatRupiah}
            onPrintRecap={handlePrintRecap}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 no-print">
          {/* Left Side: Table & Filters */}
          <div className="xl:col-span-8 space-y-4 no-print">
            <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
              <TabsList className="w-full sm:w-fit">
                <TabsTrigger value="pln">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  Listrik Prabayar
                </TabsTrigger>
                <TabsTrigger value="orbit">
                  <Wifi className="h-4 w-4" aria-hidden="true" />
                  Paket Data Orbit
                </TabsTrigger>
                <TabsTrigger value="recurring">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  Layanan Berkala
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Card className="overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    placeholder="Cari nama stasiun atau ID Pelanggan..."
                    className="pl-10"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      listPagination.setPage(1);
                    }}
                  />
                </div>
                <div className="w-full md:w-56">
                  <Select
                    value={monthFilter}
                    onValueChange={(val) => {
                      setMonthFilter(val);
                      listPagination.setPage(1);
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

              <CardContent className="p-0">
                <div className="max-h-[600px] overflow-auto relative">
                  <Table>
                    <TableHeader className="sticky top-0 z-10">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6">Tanggal</TableHead>
                        <TableHead>Stasiun</TableHead>
                        <TableHead>
                          {activeTab === "pln" ? "ID Pelanggan" : "No HP Orbit"}
                        </TableHead>
                        <TableHead className="text-right pr-6">Nominal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredData.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="p-0">
                            <EmptyState
                              icon={Receipt}
                              title="Data struk tidak ditemukan"
                              description="Sesuaikan filter bulan atau pencarian stasiun."
                            />
                          </TableCell>
                        </TableRow>
                      ) : (
                        listPagination.paginatedItems.map((trx) => (
                          <TableRow
                            key={trx.ref_id}
                            className={cn(
                              "cursor-pointer",
                              selectedTrx?.ref_id === trx.ref_id && "bg-blue-50/70"
                            )}
                            onClick={() => setSelectedTrx(trx)}
                          >
                            <TableCell className="pl-6">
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
                            <TableCell className="font-semibold text-slate-900">
                              {trx.nama_stasiun}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-slate-700">
                              {trx.meter_number || trx.phone_number || "-"}
                            </TableCell>
                            <TableCell className="text-right pr-6 font-semibold text-emerald-700 tabular-nums">
                              Rp {trx.price.toLocaleString("id-ID")}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                <TablePagination
                  currentPage={listPagination.currentPage}
                  totalPages={listPagination.totalPages}
                  totalItems={listPagination.totalItems}
                  pageSize={listPagination.pageSize}
                  onPageChange={listPagination.setPage}
                  onPageSizeChange={listPagination.setPageSize}
                  itemLabel="struk"
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Side: Receipt Preview */}
          <div className="xl:col-span-4 flex flex-col items-center xl:items-end">
            <div className="w-full max-w-[380px] print:max-w-full space-y-4">
              <Card className="no-print">
                <CardContent className="p-4">
                  <Button
                    onClick={handleDownload}
                    disabled={!selectedTrx || downloading}
                    className="w-full"
                  >
                    {downloading ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="w-4 h-4" aria-hidden="true" />
                    )}
                    Download Struk (PNG)
                  </Button>
                </CardContent>
              </Card>

            {selectedTrx ? (
              <div ref={receiptRef} className="theme-light bg-white p-6 shadow-sm border border-slate-200 print:w-full print:shadow-none print:border-none font-mono text-[13px] leading-relaxed text-slate-900 print:text-black">
                <div className="text-center mb-4">
                  <div className="text-l font-bold">** Ebiznet Multipayment **</div>
                  <div className="mt-1">
                    {new Date(selectedTrx.created_at).toLocaleString("id-ID", {
                      day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit"
                    }).replace(/\./g, ":").replace(", ", " ")}
                  </div>
                  <div className="mt-2">
                    {activeTab === "pln" ? "STRUK PEMBELIAN LISTRIK PRABAYAR" : "STRUK PEMBELIAN PULSA / PAKET DATA"}
                  </div>
                </div>

                <div className="mt-6 space-y-1">
                  {activeTab === "pln" && (
                    <div className="flex">
                      <span className="w-[110px] shrink-0">NO METER</span>
                      <span className="mr-2">:</span>
                      <span className="break-all">{selectedTrx.meter_number || "-"}</span>
                    </div>
                  )}
                  <div className="flex">
                    <span className="w-[110px] shrink-0">{idLabel}</span>
                    <span className="mr-2">:</span>
                    <span className="break-all">{idValue}</span>
                  </div>
                  {activeTab === "pln" && (
                    <>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">NAMA</span>
                        <span className="mr-2">:</span>
                        <span className="break-all">{customerName}</span>
                      </div>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">TARIF/DAYA</span>
                        <span className="mr-2">:</span>
                        <span className="break-all">{segmentPower}</span>
                      </div>
                    </>
                  )}
                  {activeTab === "orbit" && (
                    <div className="flex">
                      <span className="w-[110px] shrink-0">VOUCHER</span>
                      <span className="mr-2">:</span>
                      <span className="break-words">{voucherName}</span>
                    </div>
                  )}
                  <div className="flex">
                    <span className="w-[110px] shrink-0">NO REF</span>
                    <span className="mr-2">:</span>
                    <span className="break-all">{selectedTrx.ref_id}</span>
                  </div>
                  {activeTab === "orbit" && (
                    <div className="flex">
                      <span className="w-[110px] shrink-0">STATUS</span>
                      <span className="mr-2">:</span>
                      <span className="break-all">{selectedTrx.status === "SUCCESS" ? "BERHASIL" : selectedTrx.status}</span>
                    </div>
                  )}
                </div>

                {activeTab === "pln" && (
                  <>
                    <div className="mt-4 space-y-1">
                      <div className="flex">
                        <span className="w-[110px] shrink-0">METERAI</span>
                        <span className="mr-2">:</span>
                        <span>Rp</span>
                        <span className="flex-1 text-right">0</span>
                      </div>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">PPN</span>
                        <span className="mr-2">:</span>
                        <span>Rp</span>
                        <span className="flex-1 text-right">0</span>
                      </div>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">PBJT-TL</span>
                        <span className="mr-2">:</span>
                        <span>Rp</span>
                        <span className="flex-1 text-right">0</span>
                      </div>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">ANGSURAN</span>
                        <span className="mr-2">:</span>
                        <span>Rp</span>
                        <span className="flex-1 text-right">0</span>
                      </div>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">RP TOKEN</span>
                        <span className="mr-2">:</span>
                        <span>Rp</span>
                        <span className="flex-1 text-right">{formatRupiah(rpToken)}</span>
                      </div>
                      <div className="flex">
                        <span className="w-[110px] shrink-0">JUMLAH KWH</span>
                        <span className="mr-2">:</span>
                        <span>{kwh !== "-" ? `${kwh} kWh` : "-"}</span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div>STROOM/TOKEN :</div>
                      <div className="font-bold text-base text-center mt-2 tracking-widest break-all">
                        {tokenCode.replace(/(.{4})/g, "$1 ").trim()}
                      </div>
                    </div>
                  </>
                )}

                <div className="mt-6 space-y-1">
                  <div className="flex">
                    <span className="w-[110px] shrink-0">ADMIN BANK</span>
                    <span className="mr-2">:</span>
                    <span>Rp</span>
                    <span className="flex-1 text-right">{formatRupiah(adminFee)}</span>
                  </div>
                  <div className="flex font-bold">
                    <span className="w-[110px] shrink-0">TOTAL BAYAR</span>
                    <span className="mr-2">:</span>
                    <span>Rp</span>
                    <span className="flex-1 text-right">{formatRupiah(totalBayar)}</span>
                  </div>
                </div>

                <div className="mt-8 text-center space-y-1">
                  <div>TERIMA KASIH</div>
                  {activeTab === "pln" ? (
                    <>
                      <div>Informasi Hubungi Call Center</div>
                      <div>123 Atau hubungi PLN Terdekat</div>
                      <div>Download PLN Mobile</div>
                    </>
                  ) : null}
                </div>
              </div>
            ) : (
              <Card className="no-print">
                <CardContent className="p-0">
                  <EmptyState
                    icon={Receipt}
                    title="Belum ada struk dipilih"
                    description="Klik salah satu baris transaksi di tabel untuk menampilkan pratinjau struk."
                  />
                </CardContent>
              </Card>
            )}

            {selectedTrx && (
              <Card className="no-print">
                <CardContent className="p-4 space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Edit3 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    Keterangan Stasiun / Asset
                  </h4>
                  <Input
                    type="text"
                    placeholder="Masukkan keterangan stasiun..."
                    value={keteranganInput}
                    onChange={(e) => setKeteranganInput(e.target.value)}
                  />
                  <Button
                    onClick={handleUpdateKeterangan}
                    disabled={updatingKeterangan}
                    variant="secondary"
                    className="w-full"
                  >
                    {updatingKeterangan && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    Simpan Keterangan
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    )}

      {/* Review Dialog */}
      <Dialog open={isReviewOpen} onOpenChange={setIsReviewOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="border-b border-slate-100 px-6 py-4">
            <DialogTitle className="flex items-center gap-2">
              <Printer className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Review Keterangan &amp; Cetak
            </DialogTitle>
            <DialogDescription>
              Periksa dan lengkapi keterangan stasiun untuk periode ini sebelum mencetak.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-16 pl-4">No</TableHead>
                    <TableHead className="w-44">ID Stasiun</TableHead>
                    <TableHead className="w-48">Status Transaksi</TableHead>
                    <TableHead className="pr-4">Keterangan / Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reviewPagination.paginatedItems.map((trx, idx) => {
                    const isPlaceholder = trx.ref_id.startsWith("placeholder-");
                    return (
                      <TableRow key={trx.ref_id}>
                        <TableCell className="pl-4 text-slate-500 tabular-nums">
                          {reviewPagination.startIndex + idx + 1}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900">
                          {trx.nama_stasiun}
                        </TableCell>
                        <TableCell>
                          {isPlaceholder ? (
                            <Badge
                              variant="outline"
                              className="bg-amber-50 text-amber-800 border-amber-200"
                            >
                              Tidak Ada Transaksi
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="bg-emerald-50 text-emerald-700 border-emerald-200 tabular-nums"
                            >
                              Ada (Rp {trx.price.toLocaleString("id-ID")})
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="pr-4">
                          <Input
                            type="text"
                            placeholder="Input keterangan..."
                            value={reviewNotes[trx.asset_id] ?? ""}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({
                                ...prev,
                                [trx.asset_id]: e.target.value,
                              }))
                            }
                            className="h-9"
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <TablePagination
                compact
                currentPage={reviewPagination.currentPage}
                totalPages={reviewPagination.totalPages}
                totalItems={reviewPagination.totalItems}
                pageSize={reviewPagination.pageSize}
                onPageChange={reviewPagination.setPage}
                onPageSizeChange={reviewPagination.setPageSize}
                itemLabel="stasiun"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4">
            <Button
              variant="outline"
              onClick={() => setIsReviewOpen(false)}
            >
              Batal
            </Button>
            <Button
              onClick={handleSaveAndPrint}
              disabled={savingNotes}
            >
              {savingNotes ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Printer className="h-4 w-4" aria-hidden="true" />
              )}
              {savingNotes
                ? "Menyimpan..."
                : pendingPrintType === "table"
                ? "Simpan & Preview A4"
                : "Simpan & Cetak"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Live A4 Portrait Preview & Edit Modal */}
      <PrintPreviewEditDialog
        open={isPreviewOpen}
        onOpenChange={setIsPreviewOpen}
        mode={previewMode}
        summaryDraft={editedSummaryDraft}
        onSummaryDraftChange={setEditedSummaryDraft}
        recapDraft={editedRecapDraft}
        onRecapDraftChange={setEditedRecapDraft}
        onReset={handleResetPreviewDraft}
        onPrint={handleExecutePreviewPrint}
        formatRupiah={formatRupiah}
      />

      {/* ====== PRINT-ONLY: Full Report Layout ====== */}
      {activeTab !== "recurring" && (
      <div className={cn(
        "print-report-container",
        printMode === "table" && "print-mode-table",
        printMode === "receipts" && "print-mode-receipts",
        printMode === "recap" && "print-mode-recap"
      )}>
        <ReportSummaryTable
          filteredData={filteredData}
          activeTab={klhkTab}
          reportMonthLabel={reportMonthLabel}
          formatRupiah={formatRupiah}
          computeReceiptDetails={computeReceiptDetails}
          editedDraft={editedSummaryDraft}
        />

        <ReceiptGrid
          filteredData={filteredData}
          activeTab={klhkTab}
          reportMonthLabel={reportMonthLabel}
          formatRupiah={formatRupiah}
          computeReceiptDetails={computeReceiptDetails}
          voucherNameMap={(sku) => {
            let voucherName = "Telkomsel Data Orbit 20 GB 90 Hari";
            if (sku === "ORBIT10") voucherName = "Telkomsel Data Orbit 10 GB 7 Hari";
            if (sku === "ORBIT30") voucherName = "Telkomsel Data Orbit 30 GB 30 Hari";
            if (sku === "ORBIT50") voucherName = "Telkomsel Data Orbit 50 GB 30 Hari";
            if (sku === "ORBIT100") voucherName = "Telkomsel Data Orbit 100 GB 30 Hari";
            return voucherName;
          }}
        />

        {recapPrintState && (
          <MonthlyRecapPrint
            recapData={recapPrintState.recapData}
            startMonthLabel={recapPrintState.startMonthLabel}
            endMonthLabel={recapPrintState.endMonthLabel}
            periodSubtitle={recapPrintState.periodSubtitle}
            categoryLabel={recapPrintState.categoryLabel}
            priceBasisLabel={recapPrintState.priceBasisLabel}
            grandTotalStations={recapPrintState.grandTotalStations}
            grandTotalTrx={recapPrintState.grandTotalTrx}
            grandTotalPrice={recapPrintState.grandTotalPrice}
            formatRupiah={formatRupiah}
            editedDraft={editedRecapDraft}
          />
        )}
      </div>
      )}
      
      {/* Print Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* === SCREEN: hide print-only elements === */
        .print-report-container {
          display: none;
        }

        /* Page settings outside @media print for Chromium support */
        @page {
          size: A4 portrait;
          margin: 10mm 10mm;
        }

        @media print {
          :root {
            --background: #ffffff !important;
          }

          /* Reset Next.js layout wrappers and force pure white page background */
          html, body, main, main > div {
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            position: static !important;
            display: block !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            animation: none !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
            background-image: none !important;
            box-shadow: none !important;
          }

          /* Hide sidebar, header, screen-only UI, and any dialog/overlay portals */
          aside,
          header,
          .no-print,
          div.no-print,
          div.flex.no-print,
          [role="dialog"],
          [data-radix-portal],
          [data-slot="dialog-overlay"],
          [data-slot="dialog-content"] {
            display: none !important;
          }

          /* Show ONLY the report container cleanly in normal flow (no ghost height from hidden screen UI) */
          .print-report-container {
            display: block !important;
            position: static !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
          }

          .report-summary-page {
            page-break-after: always;
            break-after: page;
            width: 100% !important;
            box-sizing: border-box;
            background: #ffffff !important;
            background-color: #ffffff !important;
          }

          .report-summary-page .report-summary-table,
          .report-summary-page .report-summary-table tr,
          .report-summary-page .report-summary-table th,
          .report-summary-page .report-summary-table td {
            background: #ffffff !important;
            background-color: #ffffff !important;
          }

          /* Keep single-page table & recap modes strictly on 1 A4 portrait sheet */
          .print-mode-table .report-summary-page,
          .print-mode-recap .report-recap-page {
            page-break-after: auto !important;
            break-after: auto !important;
          }

          /* Hide receipts and recap when printMode is table */
          .print-mode-table .report-receipts-page,
          .print-mode-table .report-recap-page {
            display: none !important;
          }

          /* Hide table and recap when printMode is receipts */
          .print-mode-receipts .report-summary-page,
          .print-mode-receipts .report-recap-page {
            display: none !important;
          }

          /* Hide table and receipts when printMode is recap */
          .print-mode-recap .report-summary-page,
          .print-mode-recap .report-receipts-page {
            display: none !important;
          }

          /* Report pages */
          .report-page {
            page-break-after: always;
            break-after: page;
            padding: 0;
          }

          .report-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }

          .report-recap-page {
            width: 100% !important;
            box-sizing: border-box;
          }

          .report-recap-header-img {
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            display: block !important;
            margin: 0 !important;
          }

          /* Page header shown at top of every receipt page */
          .receipt-page-header {
            text-align: center;
            margin-bottom: 10px;
            padding-bottom: 6px;
            border-bottom: 1.5px solid #334155;
            font-family: 'Segoe UI', Arial, sans-serif;
          }

          /* Summary table */
          .report-summary-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10px;
            font-family: 'Segoe UI', Arial, sans-serif;
          }

          .report-summary-table th {
            background: none;
            border: 1px solid #475569;
            padding: 6px 8px;
            text-align: left;
            font-weight: 800;
            font-size: 9px;
            text-transform: uppercase;
            letter-spacing: 0.03em;
            white-space: nowrap;
          }

          .report-summary-table td {
            border: 1px solid #94a3b8;
            padding: 5px 8px;
            font-size: 10px;
          }

          .report-summary-table tfoot td {
            border-top: 2px solid #334155;
            font-size: 11px;
            padding: 8px;
          }

          /* Portrait 1-page A4 compact table layout for ReportSummaryTable */
          .report-summary-portrait-table {
            table-layout: fixed;
            width: 100%;
          }

          .report-summary-portrait-table tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }

          .report-summary-portrait-table th {
            font-size: 8px;
            padding: 4px 5px;
            letter-spacing: 0.02em;
            white-space: nowrap;
          }

          .report-summary-portrait-table td {
            font-size: 8.5px;
            line-height: 1.25;
            padding: 3.5px 5px;
            vertical-align: middle;
            word-wrap: break-word;
            overflow-wrap: break-word;
          }

          .report-summary-portrait-table tfoot td {
            font-size: 9.5px;
            padding: 5px 5px;
          }

          .summary-density-compact .report-summary-header {
            margin-bottom: 8px !important;
          }

          .summary-density-compact .report-summary-portrait-table th {
            font-size: 7.5px;
            padding: 3px 4px;
          }

          .summary-density-compact .report-summary-portrait-table td {
            font-size: 7.8px;
            line-height: 1.18;
            padding: 2.5px 4px;
          }

          .summary-density-compact .report-summary-portrait-table tfoot td {
            font-size: 8.5px;
            padding: 4px 4px;
          }

          .summary-density-ultra .report-summary-header {
            margin-bottom: 6px !important;
          }

          .summary-density-ultra .report-summary-portrait-table th {
            font-size: 7px;
            padding: 2px 3px;
          }

          .summary-density-ultra .report-summary-portrait-table td {
            font-size: 7px;
            line-height: 1.12;
            padding: 1.8px 3px;
          }

          .summary-density-ultra .report-summary-portrait-table tfoot td {
            font-size: 8px;
            padding: 3px 3px;
          }

          /* Receipt grid — base: 3 columns */
          .receipt-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            align-items: stretch;
          }

          /* PLN: 3×2 = 6 per page */
          .receipt-grid-2row {
            grid-template-rows: repeat(2, 1fr);
          }

          /* Orbit: 3×4 = 12 per page */
          .receipt-grid-4row {
            grid-template-rows: repeat(4, 1fr);
          }

          .receipt-grid-item {
            break-inside: avoid;
            page-break-inside: avoid;
            text-align: center;
            display: flex;
            flex-direction: column;
          }

          .receipt-card {
            border: 1px solid #64748b;
            padding: 8px 10px;
            font-family: 'Courier New', Courier, monospace;
            font-size: 9px;
            line-height: 1.4;
            text-align: left;
            background: transparent;
            /* Stretch card to fill row height equally */
            flex: 1;
            display: flex;
            flex-direction: column;
          }

          .receipt-station-label {
            font-size: 10px;
            font-weight: 800;
            text-align: center;
            margin-top: 3px;
            padding: 3px 6px;
            background: transparent;
            border: 1px solid #64748b;
            text-transform: uppercase;
            letter-spacing: 0.03em;
          }

          .receipt-info {
            line-height: 1.5;
          }

          .receipt-row {
            display: flex;
            font-size: 9px;
          }

          .receipt-label {
            width: 75px;
            flex-shrink: 0;
            font-size: 9px;
          }

          .receipt-value {
            margin-left: 4px;
            word-break: break-all;
          }

          .receipt-amount {
            flex: 1;
            text-align: right;
          }

          /* Each receipt page breaks after itself */
          .report-receipts-page {
            page-break-after: always;
            break-after: page;
          }

          .report-receipts-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}} />
    </div>
  );
}
