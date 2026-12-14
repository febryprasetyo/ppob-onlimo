"use client";

import React, { useState, useMemo } from "react";
import {
  CalendarRange,
  Calendar,
  Printer,
  Download,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
  Zap,
  Wifi,
  Building2,
  CreditCard,
  Search,
  ArrowRight,
  TrendingUp,
  Layers,
  CheckCircle2,
  Check,
  X,
  RotateCcw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { MonthlyRecapItem } from "./MonthlyRecapPrint";

interface TrxData {
  ref_id: string;
  nama_stasiun: string;
  meter_number?: string;
  phone_number?: string;
  sku: string;
  price: number;
  status: string;
  token_sn?: string;
  created_at: string;
  provinsi?: string;
  kabupaten?: string;
  detail_lokasi?: string;
  keterangan?: string;
  asset_id: number;
}

interface MonthlyRecapViewProps {
  initialCategory?: "all" | "pln" | "orbit";
  dataPln: TrxData[];
  dataOrbit: TrxData[];
  computeReceiptDetails: (trx: TrxData) => { totalBayar: number };
  formatRupiah: (amount: number) => string;
  onPrintRecap: (recapProps: {
    recapData: MonthlyRecapItem[];
    startMonthLabel: string;
    endMonthLabel: string;
    periodSubtitle?: string;
    categoryLabel: string;
    priceBasisLabel: string;
    grandTotalStations: number;
    grandTotalTrx: number;
    grandTotalPrice: number;
  }) => void;
}

function ExpandedMonthStationsTable({
  monthLabel,
  totalPrice,
  stations,
  formatRupiah,
}: {
  monthLabel: string;
  totalPrice: number;
  stations: MonthlyRecapItem["stations"];
  formatRupiah: (amount: number) => string;
}) {
  const pagination = usePagination(stations, 10);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>
            Daftar Stasiun {monthLabel} ({stations.length} Transaksi)
          </span>
        </div>
        <span className="text-xs font-semibold text-slate-600 tabular-nums">
          Subtotal: Rp {formatRupiah(totalPrice)}
        </span>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">No</TableHead>
              <TableHead>Stasiun</TableHead>
              <TableHead>Layanan</TableHead>
              <TableHead>ID Pelanggan / HP</TableHead>
              <TableHead>Tanggal</TableHead>
              <TableHead className="text-right">Nominal Struk</TableHead>
              <TableHead className="text-right">HPP</TableHead>
              <TableHead className="pr-4">Lokasi / Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagination.paginatedItems.map((st, sIdx) => (
              <TableRow key={`${st.ref_id}-${sIdx}`} className="text-xs">
                <TableCell className="pl-4 text-slate-500 tabular-nums">
                  {pagination.startIndex + sIdx + 1}
                </TableCell>
                <TableCell className="font-semibold text-slate-900">
                  {st.nama_stasiun}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={cn(
                      st.category === "pln"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    )}
                  >
                    {st.category === "pln" ? "PLN" : "Orbit"}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-slate-700">
                  {st.id_customer}
                </TableCell>
                <TableCell className="text-slate-600 tabular-nums">
                  {new Date(st.created_at).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                  Rp {formatRupiah(st.receiptPrice)}
                </TableCell>
                <TableCell className="text-right text-slate-700 tabular-nums">
                  Rp {formatRupiah(st.price)}
                </TableCell>
                <TableCell className="pr-4 text-slate-500 max-w-[200px] truncate">
                  {st.keterangan || st.detail_lokasi || st.kabupaten || "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <TablePagination
        compact
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="transaksi"
      />
    </div>
  );
}

export function MonthlyRecapView({
  initialCategory = "all",
  dataPln,
  dataOrbit,
  computeReceiptDetails,
  formatRupiah,
  onPrintRecap,
}: MonthlyRecapViewProps) {
  // Helper to ensure ONLY genuine SUCCESS transactions are counted
  const isSuccessfulTransaction = (t: TrxData) => {
    const isStatusSuccess = String(t.status || "").trim().toUpperCase() === "SUCCESS";
    const hasValidPrice = Number(t.price) > 0;
    const isNotPlaceholder = !String(t.ref_id || "").startsWith("placeholder-");
    return isStatusSuccess && hasValidPrice && isNotPlaceholder;
  };

  // Combine all transactions with category tag (strictly SUCCESS only)
  const allTransactions = useMemo(() => {
    const plnList = dataPln
      .filter(isSuccessfulTransaction)
      .map((t) => ({ ...t, category: "pln" as const }));
    const orbitList = dataOrbit
      .filter(isSuccessfulTransaction)
      .map((t) => ({ ...t, category: "orbit" as const }));
    return [...plnList, ...orbitList];
  }, [dataPln, dataOrbit]);

  // Extract all unique YYYY-MM sorted chronologically (ascending)
  const chronologicalMonths = useMemo(() => {
    const set = new Set<string>();
    allTransactions.forEach((t) => {
      const d = new Date(t.created_at);
      if (!isNaN(d.getTime())) {
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        set.add(ym);
      }
    });
    return Array.from(set).sort();
  }, [allTransactions]);

  const formatMonthName = (yearMonth: string) => {
    if (!yearMonth) return "-";
    const [year, month] = yearMonth.split("-");
    const d = new Date(parseInt(year), parseInt(month) - 1, 1);
    return d.toLocaleString("id-ID", { month: "long", year: "numeric" });
  };

  // State filters
  const [startMonth, setStartMonth] = useState<string>(() => {
    if (chronologicalMonths.length === 0) return "";
    // Default to 4 months before latest or first
    return chronologicalMonths[Math.max(0, chronologicalMonths.length - 4)] || chronologicalMonths[0];
  });

  const [endMonth, setEndMonth] = useState<string>(() => {
    if (chronologicalMonths.length === 0) return "";
    return chronologicalMonths[chronologicalMonths.length - 1];
  });

  // State to hold excluded months within the selected range
  const [excludedMonths, setExcludedMonths] = useState<string[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<"all" | "pln" | "orbit">(
    initialCategory || "all"
  );
  const [priceBasis, setPriceBasis] = useState<"receipt" | "hpp">("receipt");
  const [expandedMonths, setExpandedMonths] = useState<{ [ym: string]: boolean }>({});
  const [searchQuery, setSearchQuery] = useState("");

  // Quick preset handler (default 4 months, 6 months, year, all)
  const handleApplyPreset = (preset: "all" | "last4" | "last6" | "currentYear") => {
    if (chronologicalMonths.length === 0) return;
    const latest = chronologicalMonths[chronologicalMonths.length - 1];
    setEndMonth(latest);
    setExcludedMonths([]); // Reset exclusion on preset change
    recapPagination.setPage(1);

    if (preset === "all") {
      setStartMonth(chronologicalMonths[0]);
    } else if (preset === "last4") {
      const idx = Math.max(0, chronologicalMonths.length - 4);
      setStartMonth(chronologicalMonths[idx]);
    } else if (preset === "last6") {
      const idx = Math.max(0, chronologicalMonths.length - 6);
      setStartMonth(chronologicalMonths[idx]);
    } else if (preset === "currentYear") {
      const currentYear = new Date().getFullYear().toString();
      const yearMonths = chronologicalMonths.filter((m) => m.startsWith(currentYear));
      if (yearMonths.length > 0) {
        setStartMonth(yearMonths[0]);
        setEndMonth(yearMonths[yearMonths.length - 1]);
      } else {
        setStartMonth(chronologicalMonths[0]);
      }
    }
  };

  // Normalized range
  const normalizedRange = useMemo(() => {
    if (!startMonth || !endMonth) return { min: "", max: "" };
    if (startMonth <= endMonth) return { min: startMonth, max: endMonth };
    return { min: endMonth, max: startMonth };
  }, [startMonth, endMonth]);

  // All chronological months within the normalized range
  const allMonthsInRange = useMemo(() => {
    const { min, max } = normalizedRange;
    if (!min || !max) return [];
    return chronologicalMonths.filter((m) => m >= min && m <= max);
  }, [chronologicalMonths, normalizedRange]);

  // Active months (excluding any that were toggled off)
  const activeMonths = useMemo(() => {
    return allMonthsInRange.filter((m) => !excludedMonths.includes(m));
  }, [allMonthsInRange, excludedMonths]);

  // Excluded month names for labeling
  const excludedMonthNames = useMemo(() => {
    return allMonthsInRange
      .filter((m) => excludedMonths.includes(m))
      .map(formatMonthName);
  }, [allMonthsInRange, excludedMonths]);

  // Formatted period subtitle for header print and export (clean without extra text)
  const periodSubtitle = useMemo(() => {
    if (!normalizedRange.min || !normalizedRange.max) return "";
    const startLabel = formatMonthName(normalizedRange.min);
    const endLabel = formatMonthName(normalizedRange.max);
    return `Periode: ${startLabel} s/d ${endLabel}`;
  }, [normalizedRange]);

  // Toggle exclusion for a month
  const toggleMonthExclusion = (ym: string) => {
    setExcludedMonths((prev) => {
      if (prev.includes(ym)) {
        return prev.filter((m) => m !== ym);
      } else {
        // Prevent excluding all months (keep at least 1 month active)
        if (activeMonths.length <= 1 && !prev.includes(ym)) {
          return prev;
        }
        return [...prev, ym];
      }
    });
  };

  const handleIncludeAllMonths = () => {
    setExcludedMonths([]);
  };

  // Compute monthly recap aggregation
  const recapData = useMemo<MonthlyRecapItem[]>(() => {
    const { min, max } = normalizedRange;
    if (!min || !max || activeMonths.length === 0) return [];

    return activeMonths.map((ym) => {
      // Filter transactions for this month and category (strictly SUCCESS only)
      const monthTrxs = allTransactions.filter((trx) => {
        if (!isSuccessfulTransaction(trx)) return false;

        const d = new Date(trx.created_at);
        const trxYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        if (trxYm !== ym) return false;

        if (categoryFilter === "pln" && trx.category !== "pln") return false;
        if (categoryFilter === "orbit" && trx.category !== "orbit") return false;

        return true;
      });

      // Filter by search query if applicable
      const filteredForSearch = searchQuery.trim()
        ? monthTrxs.filter((t) => {
          const query = searchQuery.toLowerCase();
          const id = t.meter_number || t.phone_number || "";
          return (
            t.nama_stasiun.toLowerCase().includes(query) ||
            id.toLowerCase().includes(query) ||
            (t.keterangan || "").toLowerCase().includes(query)
          );
        })
        : monthTrxs;

      const uniqueStations = Array.from(new Set(filteredForSearch.map((t) => t.nama_stasiun)));

      const stations = filteredForSearch.map((t) => {
        const receiptVal = computeReceiptDetails(t).totalBayar;
        const hppVal = Number(t.price) || 0;
        return {
          ref_id: t.ref_id,
          nama_stasiun: t.nama_stasiun,
          category: t.category,
          id_customer: t.meter_number || t.phone_number || "-",
          price: hppVal,
          receiptPrice: receiptVal,
          token_sn: t.token_sn,
          created_at: t.created_at,
          keterangan: t.keterangan,
          detail_lokasi: t.detail_lokasi,
          provinsi: t.provinsi,
          kabupaten: t.kabupaten,
        };
      });

      const totalPrice = stations.reduce((sum, s) => {
        return sum + (priceBasis === "receipt" ? s.receiptPrice : s.price);
      }, 0);

      return {
        yearMonth: ym,
        monthLabel: formatMonthName(ym),
        stationCount: uniqueStations.length,
        trxCount: stations.length,
        totalPrice,
        stations,
      };
    });
  }, [
    activeMonths,
    normalizedRange,
    allTransactions,
    categoryFilter,
    priceBasis,
    searchQuery,
    computeReceiptDetails,
  ]);

  // Grand totals across all months in the selected range
  const grandTotals = useMemo(() => {
    let sumStations = 0;
    const allFilteredStationsInPeriod = new Set<string>();
    let totalTrx = 0;
    let totalPrice = 0;

    recapData.forEach((item) => {
      item.stations.forEach((s) => {
        allFilteredStationsInPeriod.add(s.nama_stasiun);
      });
      sumStations += item.stationCount;
      totalTrx += item.trxCount;
      totalPrice += item.totalPrice;
    });

    const averagePerMonth = recapData.length > 0 ? Math.round(totalPrice / recapData.length) : 0;

    return {
      sumStations,
      distinctStations: allFilteredStationsInPeriod.size,
      totalTrx,
      totalPrice,
      averagePerMonth,
      monthsCount: recapData.length,
    };
  }, [recapData]);

  const recapPagination = usePagination(recapData, 12);

  // Toggle expand month
  const toggleExpand = (ym: string) => {
    setExpandedMonths((prev) => ({
      ...prev,
      [ym]: !prev[ym],
    }));
  };

  const expandAll = () => {
    const next: { [ym: string]: boolean } = {};
    recapData.forEach((item) => {
      next[item.yearMonth] = true;
    });
    setExpandedMonths(next);
  };

  const collapseAll = () => {
    setExpandedMonths({});
  };

  // Excel Export (.xls XML Spreadsheet with formatting, colors, column widths & number formats)
  const handleExportExcel = () => {
    if (recapData.length === 0) return;

    const escapeXml = (str: any) => {
      if (str === null || str === undefined) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
    };

    const startLabel = formatMonthName(normalizedRange.min);
    const endLabel = formatMonthName(normalizedRange.max);
    const categoryName =
      categoryFilter === "all"
        ? "Semua (PLN & Orbit)"
        : categoryFilter === "pln"
          ? "Listrik Prabayar (PLN)"
          : "Paket Data Orbit";
    const basisName =
      priceBasis === "receipt" ? "Total Bayar Struk (Resmi)" : "Harga Modal / HPP";

    let xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Title>Rekapan Pembelian Struk Transaksi</Title>
  <Author>Onlimo PPOB System</Author>
  <Created>${new Date().toISOString()}</Created>
 </DocumentProperties>
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#000000"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="DocTitle">
   <Font ss:FontName="Calibri" ss:Size="15" ss:Bold="1" ss:Color="#0F172A"/>
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="DocSubtitle">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#334155"/>
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="DocMeta">
   <Font ss:FontName="Calibri" ss:Size="10" ss:Italic="1" ss:Color="#64748B"/>
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="ThHeader">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#000000"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#000000"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#000000"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#000000"/>
   </Borders>
  </Style>
  <Style ss:ID="CellCenter">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="CellLeft">
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="CellText">
   <NumberFormat ss:Format="@"/>
   <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="CellCurrency">
   <NumberFormat ss:Format="&quot;Rp &quot;#,##0"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F172A"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="GrandTotalRow">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Double" ss:Weight="3" ss:Color="#000000"/>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#000000"/>
   </Borders>
  </Style>
  <Style ss:ID="GrandTotalCurrency">
   <Font ss:FontName="Calibri" ss:Size="12" ss:Bold="1" ss:Color="#4ADE80"/>
   <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="&quot;Rp &quot;#,##0"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Top" ss:LineStyle="Double" ss:Weight="3" ss:Color="#000000"/>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#000000"/>
   </Borders>
  </Style>
 </Styles>

 <Worksheet ss:Name="Rekapan Bulanan">
  <Table>
   <Column ss:Width="45"/>
   <Column ss:Width="160"/>
   <Column ss:Width="120"/>
   <Column ss:Width="130"/>
   <Column ss:Width="180"/>
   <Row ss:Height="24">
    <Cell ss:StyleID="DocTitle"><Data ss:Type="String">REKAPAN PEMBELIAN STRUK TRANSAKSI PER BULAN</Data></Cell>
   </Row>
   <Row ss:Height="20">
    <Cell ss:StyleID="DocSubtitle"><Data ss:Type="String">${escapeXml(periodSubtitle)}</Data></Cell>
   </Row>
   <Row ss:Height="18">
    <Cell ss:StyleID="DocMeta"><Data ss:Type="String">Kategori: ${escapeXml(categoryName)} | Basis: ${escapeXml(basisName)} | Diekspor: ${new Date().toLocaleDateString("id-ID")}</Data></Cell>
   </Row>
   <Row ss:Height="12"/>
   <Row ss:Height="22">
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Periode Bulan</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Total Stasiun</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Total Transaksi</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Total Harga Pembelian</Data></Cell>
   </Row>`;

    recapData.forEach((item, idx) => {
      xml += `
   <Row ss:Height="20">
    <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>
    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXml(item.monthLabel)}</Data></Cell>
    <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${item.stationCount}</Data></Cell>
    <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${item.trxCount}</Data></Cell>
    <Cell ss:StyleID="CellCurrency"><Data ss:Type="Number">${item.totalPrice}</Data></Cell>
   </Row>`;
    });

    xml += `
   <Row ss:Height="24">
    <Cell ss:StyleID="GrandTotalRow"><Data ss:Type="String"></Data></Cell>
    <Cell ss:StyleID="GrandTotalRow"><Data ss:Type="String">GRAND TOTAL</Data></Cell>
    <Cell ss:StyleID="GrandTotalRow"><Data ss:Type="Number">${grandTotals.sumStations}</Data></Cell>
    <Cell ss:StyleID="GrandTotalRow"><Data ss:Type="Number">${grandTotals.totalTrx}</Data></Cell>
    <Cell ss:StyleID="GrandTotalCurrency"><Data ss:Type="Number">${grandTotals.totalPrice}</Data></Cell>
   </Row>
  </Table>
 </Worksheet>

 <Worksheet ss:Name="Detail Stasiun">
  <Table>
   <Column ss:Width="40"/>
   <Column ss:Width="130"/>
   <Column ss:Width="160"/>
   <Column ss:Width="90"/>
   <Column ss:Width="140"/>
   <Column ss:Width="110"/>
   <Column ss:Width="140"/>
   <Column ss:Width="180"/>
   <Column ss:Width="130"/>
   <Column ss:Width="130"/>
   <Column ss:Width="200"/>
   <Row ss:Height="24">
    <Cell ss:StyleID="DocTitle"><Data ss:Type="String">RINCIAN TRANSAKSI STASIUN PER BULAN</Data></Cell>
   </Row>
   <Row ss:Height="20">
    <Cell ss:StyleID="DocSubtitle"><Data ss:Type="String">${escapeXml(periodSubtitle)}</Data></Cell>
   </Row>
   <Row ss:Height="12"/>
   <Row ss:Height="22">
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">No</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Periode Bulan</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Nama Stasiun</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Kategori</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">ID Pelanggan / HP</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Tanggal</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Nominal (Rp)</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">No Ref / Token</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Provinsi</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Kabupaten</Data></Cell>
    <Cell ss:StyleID="ThHeader"><Data ss:Type="String">Keterangan / Lokasi</Data></Cell>
   </Row>`;

    let rowNum = 1;
    recapData.forEach((m) => {
      m.stations.forEach((s) => {
        const priceVal = priceBasis === "receipt" ? s.receiptPrice : s.price;
        const d = new Date(s.created_at).toLocaleDateString("id-ID");
        xml += `
   <Row ss:Height="19">
    <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${rowNum++}</Data></Cell>
    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXml(m.monthLabel)}</Data></Cell>
    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXml(s.nama_stasiun)}</Data></Cell>
    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(s.category.toUpperCase())}</Data></Cell>
    <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(s.id_customer || "-")}</Data></Cell>
    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${escapeXml(d)}</Data></Cell>
    <Cell ss:StyleID="CellCurrency"><Data ss:Type="Number">${priceVal}</Data></Cell>
    <Cell ss:StyleID="CellText"><Data ss:Type="String">${escapeXml(s.token_sn || s.ref_id || "-")}</Data></Cell>
    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXml(s.provinsi || "-")}</Data></Cell>
    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXml(s.kabupaten || "-")}</Data></Cell>
    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${escapeXml(s.keterangan || s.detail_lokasi || "-")}</Data></Cell>
   </Row>`;
      });
    });

    xml += `
  </Table>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([xml], {
      type: "application/vnd.ms-excel;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rekapan-struk-${normalizedRange.min}-sd-${normalizedRange.max}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // CSV Export fallback
  const handleExportCsv = () => {
    if (recapData.length === 0) return;

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "REKAPAN PERBULAN STRUK TRANSAKSI\n";
    csvContent += `"${periodSubtitle}"\n`;
    csvContent += `Kategori,${categoryFilter === "all" ? "Semua (PLN & Orbit)" : categoryFilter === "pln" ? "Listrik PLN" : "Orbit"}\n`;
    csvContent += `Basis Harga,${priceBasis === "receipt" ? "Total Bayar Struk" : "Harga HPP"}\n\n`;

    // Monthly summary table
    csvContent += "No,Periode Bulan,Total Stasiun,Total Transaksi,Total Harga (Rp)\n";
    recapData.forEach((item, idx) => {
      csvContent += `${idx + 1},"${item.monthLabel}",${item.stationCount},${item.trxCount},${item.totalPrice}\n`;
    });
    csvContent += `,"GRAND TOTAL",${grandTotals.sumStations},${grandTotals.totalTrx},${grandTotals.totalPrice}\n\n`;

    // Station details section
    csvContent += "DETAIL TRANSAKSI STASIUN PER BULAN\n";
    csvContent += "Bulan,No,Nama Stasiun,Kategori,ID Pelanggan / HP,Nominal (Rp),Tanggal,Provinsi,Kabupaten,Keterangan\n";
    recapData.forEach((m) => {
      m.stations.forEach((s, sIdx) => {
        const priceVal = priceBasis === "receipt" ? s.receiptPrice : s.price;
        const d = new Date(s.created_at).toLocaleDateString("id-ID");
        csvContent += `"${m.monthLabel}",${sIdx + 1},"${s.nama_stasiun}",${s.category.toUpperCase()},"${s.id_customer}",${priceVal},"${d}","${s.provinsi || ""}","${s.kabupaten || ""}","${s.keterangan || ""}"\n`;
      });
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `rekapan-struk-${normalizedRange.min}-sd-${normalizedRange.max}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print trigger
  const handleTriggerPrint = () => {
    onPrintRecap({
      recapData,
      startMonthLabel: formatMonthName(normalizedRange.min),
      endMonthLabel: formatMonthName(normalizedRange.max),
      periodSubtitle,
      categoryLabel:
        categoryFilter === "all"
          ? "Semua (PLN & Orbit)"
          : categoryFilter === "pln"
            ? "Listrik Prabayar (PLN)"
            : "Paket Data Orbit",
      priceBasisLabel:
        priceBasis === "receipt" ? "Total Bayar Struk (Resmi)" : "Harga Modal / HPP",
      grandTotalStations: grandTotals.sumStations,
      grandTotalTrx: grandTotals.totalTrx,
      grandTotalPrice: grandTotals.totalPrice,
    });
  };

  return (
    <div className="space-y-6">
      {/* Control Panel Card */}
      <Card>
        <CardHeader className="border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Filter Rentang Periode Bulan
            </CardTitle>
            <CardDescription>
              Pilih bulan awal dan bulan akhir untuk melihat rekapan transaksi per bulan.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">
              Preset:
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleApplyPreset("last4")}
            >
              4 Bulan Terakhir
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleApplyPreset("last6")}
            >
              6 Bulan Terakhir
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleApplyPreset("currentYear")}
            >
              Tahun Ini
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleApplyPreset("all")}
            >
              Semua Data
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Selectors Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label>Bulan Awal</Label>
              <Select
                value={startMonth}
                onValueChange={(val) => {
                  setStartMonth(val);
                  recapPagination.setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Bulan Awal" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {chronologicalMonths.map((m) => (
                    <SelectItem key={`start-${m}`} value={m}>
                      {formatMonthName(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Bulan Akhir</Label>
              <Select
                value={endMonth}
                onValueChange={(val) => {
                  setEndMonth(val);
                  recapPagination.setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Bulan Akhir" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {chronologicalMonths.map((m) => (
                    <SelectItem key={`end-${m}`} value={m}>
                      {formatMonthName(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Kategori Layanan</Label>
              <Select
                value={categoryFilter}
                onValueChange={(val: any) => {
                  setCategoryFilter(val);
                  recapPagination.setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua (PLN &amp; Orbit)</SelectItem>
                  <SelectItem value="pln">Listrik Prabayar (PLN)</SelectItem>
                  <SelectItem value="orbit">Paket Data Orbit</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Basis Perhitungan</Label>
              <Select
                value={priceBasis}
                onValueChange={(val: any) => setPriceBasis(val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Basis Harga" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="receipt">
                    Nominal Struk (Total Bayar)
                  </SelectItem>
                  <SelectItem value="hpp">
                    Harga Modal / Beli (HPP)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Month Inclusion / Exclusion Toggle Bar */}
          {allMonthsInRange.length > 1 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Calendar
                    className="h-4 w-4 text-blue-600 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Bulan yang Disertakan ({activeMonths.length} dari{" "}
                        {allMonthsInRange.length} bulan)
                      </span>
                      {excludedMonths.length > 0 && (
                        <Badge
                          variant="outline"
                          className="bg-rose-50 text-rose-700 border-rose-200"
                        >
                          {excludedMonths.length} Dilewati
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Klik bulan di bawah untuk mengecualikan atau memasukkan kembali ke dalam rekapan.
                    </p>
                  </div>
                </div>

                {excludedMonths.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleIncludeAllMonths}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Aktifkan Semua
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {allMonthsInRange.map((ym) => {
                  const isExcluded = excludedMonths.includes(ym);
                  return (
                    <button
                      key={`toggle-${ym}`}
                      type="button"
                      onClick={() => toggleMonthExclusion(ym)}
                      className={cn(
                        "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors select-none",
                        !isExcluded
                          ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
                          : "border-dashed border-slate-300 bg-white text-slate-500 hover:border-slate-400 hover:text-slate-700"
                      )}
                    >
                      {!isExcluded ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <X
                          className="h-3.5 w-3.5 text-rose-600"
                          aria-hidden="true"
                        />
                      )}
                      <span className={cn(isExcluded && "line-through")}>
                        {formatMonthName(ym)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {excludedMonths.length > 0 && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle
                    className="h-4 w-4 text-amber-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Bulan yang dilewati ({excludedMonthNames.join(", ")}) tidak dihitung dalam tabel, cetak, maupun ekspor.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons & Quick Search Row */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
            <div className="relative w-full md:w-80">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Cari stasiun dalam rekapan..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  recapPagination.setPage(1);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-end">
              <Button variant="outline" onClick={handleExportExcel}>
                <FileSpreadsheet
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
                Export Excel (.xls)
              </Button>
              <Button variant="outline" onClick={handleExportCsv}>
                <Download className="h-4 w-4" aria-hidden="true" />
                CSV
              </Button>
              <Button onClick={handleTriggerPrint}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Cetak Rekapan
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Periode Terpilih"
          value={formatMonthName(normalizedRange.min)}
          subtitle={`s/d ${formatMonthName(normalizedRange.max)} • ${grandTotals.monthsCount
            } Bulan`}
          icon={CalendarRange}
        />
        <StatCard
          title="Total Stasiun Terlayani"
          value={`${grandTotals.sumStations} Stasiun`}
          subtitle={`${grandTotals.distinctStations} unik • ${grandTotals.totalTrx} transaksi`}
          icon={Building2}
        />
        <StatCard
          title="Grand Total Pembelian"
          value={`Rp ${formatRupiah(grandTotals.totalPrice)}`}
          subtitle="Akumulasi dalam rentang periode"
          icon={CreditCard}
          tone="primary"
        />
        <StatCard
          title="Rata-rata per Bulan"
          value={`Rp ${formatRupiah(grandTotals.averagePerMonth)}`}
          subtitle="Estimasi pengeluaran bulanan"
          icon={TrendingUp}
        />
      </div>

      {/* Main Recap Table */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Tabel Rekapan Pembelian Per Bulan
            </CardTitle>
            <CardDescription>
              Rincian jumlah stasiun, transaksi berhasil, dan total nominal per bulan.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={expandAll}>
              Buka Semua Detail
            </Button>
            <Button variant="ghost" size="sm" onClick={collapseAll}>
              Tutup Semua Detail
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-14 pl-6 text-center">No</TableHead>
                  <TableHead>Periode Bulan</TableHead>
                  <TableHead className="text-center">Jumlah Stasiun</TableHead>
                  <TableHead className="text-center">Transaksi</TableHead>
                  <TableHead className="text-right">Total Pembelian</TableHead>
                  <TableHead className="w-28 text-center pr-6">
                    Detail
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recapData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="p-0">
                      <EmptyState
                        icon={CalendarRange}
                        title="Tidak ada data pada rentang bulan ini"
                        description="Sesuaikan pilihan Bulan Awal dan Bulan Akhir di atas."
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  recapPagination.paginatedItems.map((item, idx) => {
                    const isExpanded = !!expandedMonths[item.yearMonth];
                    return (
                      <React.Fragment key={item.yearMonth}>
                        <TableRow
                          className={cn(
                            "cursor-pointer",
                            isExpanded && "bg-blue-50/30"
                          )}
                          onClick={() => toggleExpand(item.yearMonth)}
                        >
                          <TableCell className="pl-6 text-center text-slate-500 tabular-nums">
                            {recapPagination.startIndex + idx + 1}
                          </TableCell>
                          <TableCell>
                            <p className="font-semibold text-slate-900">
                              {item.monthLabel}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              {item.yearMonth}
                            </p>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant="secondary" className="tabular-nums">
                              {item.stationCount} Stasiun
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center text-slate-700 tabular-nums">
                            {item.trxCount} Transaksi
                          </TableCell>
                          <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                            Rp {formatRupiah(item.totalPrice)}
                          </TableCell>
                          <TableCell
                            className="text-center pr-6"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleExpand(item.yearMonth)}
                            >
                              <span>{isExpanded ? "Tutup" : "Lihat"}</span>
                              {isExpanded ? (
                                <ChevronUp
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronDown
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              )}
                            </Button>
                          </TableCell>
                        </TableRow>

                        {isExpanded && (
                          <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                            <TableCell colSpan={6} className="p-4 pl-10 pr-6">
                              <ExpandedMonthStationsTable
                                monthLabel={item.monthLabel}
                                totalPrice={item.totalPrice}
                                stations={item.stations}
                                formatRupiah={formatRupiah}
                              />
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </TableBody>

              {recapData.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-900 text-white border-t border-slate-800">
                    <td
                      colSpan={2}
                      className="py-4 pl-6 text-sm font-semibold text-left"
                    >
                      GRAND TOTAL ({recapData.length} Bulan)
                    </td>
                    <td className="text-center text-sm font-semibold text-blue-300 tabular-nums">
                      <div>{grandTotals.sumStations} Stasiun</div>
                      {grandTotals.distinctStations !==
                        grandTotals.sumStations && (
                          <div className="text-xs font-normal text-slate-300">
                            ({grandTotals.distinctStations} unik)
                          </div>
                        )}
                    </td>
                    <td className="text-center text-sm font-semibold text-slate-200 tabular-nums">
                      {grandTotals.totalTrx} Transaksi
                    </td>
                    <td className="text-right text-base font-bold text-emerald-400 tabular-nums">
                      Rp {formatRupiah(grandTotals.totalPrice)}
                    </td>
                    <td className="pr-6" />
                  </tr>
                </tfoot>
              )}
            </Table>
          </div>
          <TablePagination
            currentPage={recapPagination.currentPage}
            totalPages={recapPagination.totalPages}
            totalItems={recapPagination.totalItems}
            pageSize={recapPagination.pageSize}
            onPageChange={recapPagination.setPage}
            onPageSizeChange={recapPagination.setPageSize}
            pageSizeOptions={[6, 12, 24, 50]}
            itemLabel="bulan"
          />
        </CardContent>
      </Card>
    </div>
  );
}
