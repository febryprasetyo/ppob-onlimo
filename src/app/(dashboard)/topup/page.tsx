"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Smartphone,
  Wifi,
  Wallet,
  Zap,
  Globe,
  Search,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Upload,
  Receipt,
  Eye,
  Check,
  X,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { BookYearSelect } from "@/components/book-year-select";
import { cn } from "@/lib/utils";
import {
  detectPhoneProvider,
  PhoneProvider,
  PROVIDER_DETAILS,
} from "@/lib/topup/phone-prefix-detector";
import { TopupProduct, TopupCategory } from "@/lib/topup/types";
import {
  DEFAULT_EMONEY_QUICK_AMOUNTS,
  buildEmoneyQuickOptions,
  resolveEmoneyProductForAmount,
} from "@/lib/topup/emoney-sku-resolver";
import { TopupReceiptModal } from "@/components/topup/topup-receipt-modal";

const CATEGORIES: {
  id: TopupCategory;
  name: string;
  icon: any;
  desc: string;
}[] = [
  {
    id: "PULSA",
    name: "Pulsa Reguler",
    icon: Smartphone,
    desc: "Semua operator",
  },
  {
    id: "PAKET_DATA",
    name: "Paket Data",
    icon: Wifi,
    desc: "Kuota internet",
  },
  {
    id: "EMONEY",
    name: "E-Money",
    icon: Wallet,
    desc: "DANA, GoPay, OVO",
  },
  {
    id: "PLN_TOKEN",
    name: "Token PLN",
    icon: Zap,
    desc: "Listrik prabayar",
  },
  {
    id: "INTERNET_BILL",
    name: "IndiHome",
    icon: Globe,
    desc: "Tagihan internet",
  },
];

const EMONEY_BRANDS = [
  { id: "ALL", name: "Semua" },
  { id: "DANA", name: "DANA" },
  { id: "GOPAY", name: "GoPay" },
  { id: "OVO", name: "OVO" },
  { id: "SHOPEEPAY", name: "ShopeePay" },
  { id: "LINKAJA", name: "LinkAja" },
];

export default function TopupMerchantPage() {
  const [activeTab, setActiveTab] = useState<
    "catalog" | "history" | "admin_import"
  >("catalog");
  const [selectedCategory, setSelectedCategory] =
    useState<TopupCategory>("PULSA");

  // Catalog State
  const [products, setProducts] = useState<TopupProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [searchProduct, setSearchProduct] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<TopupProduct | null>(
    null
  );

  // Form Inputs
  const [customerTarget, setCustomerTarget] = useState("");
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>("ALL");
  const [autoDetectedProvider, setAutoDetectedProvider] =
    useState<PhoneProvider>("UNKNOWN");

  // E-Money specific
  const [emoneyMode, setEmoneyMode] = useState<"FIXED" | "VARIABLE">(
    "VARIABLE"
  );
  const [customAmount, setCustomAmount] = useState<number>(50000);
  const [inquiryResult, setInquiryResult] = useState<any | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  const [checkingInquiry, setCheckingInquiry] = useState(false);

  const emoneyQuickOptions = useMemo(
    () =>
      buildEmoneyQuickOptions(
        products,
        selectedBrandFilter,
        DEFAULT_EMONEY_QUICK_AMOUNTS
      ),
    [products, selectedBrandFilter]
  );

  const resolvedEmoney = useMemo(() => {
    if (selectedCategory !== "EMONEY" || emoneyMode !== "VARIABLE") {
      return null;
    }
    return resolveEmoneyProductForAmount(
      products,
      selectedBrandFilter,
      customAmount
    );
  }, [selectedCategory, emoneyMode, products, selectedBrandFilter, customAmount]);

  const emoneyMinAmount = resolvedEmoney?.variableProduct?.limits?.min_amount ?? 10000;
  const emoneyMaxAmount = resolvedEmoney?.variableProduct?.limits?.max_amount ?? 10000000;
  const emoneyStepAmount = resolvedEmoney?.variableProduct?.limits?.increment_amount ?? 1000;

  const requiresInquiry =
    selectedCategory === "INTERNET_BILL" ||
    (selectedCategory === "EMONEY" &&
      (selectedProduct
        ? selectedProduct.flow_type === "POSTPAID"
        : emoneyMode === "VARIABLE"));

  // PLN Subscriber specific
  const [plnSubscriber, setPlnSubscriber] = useState<{
    name: string;
    segment_power?: string;
  } | null>(null);
  const [checkingPln, setCheckingPln] = useState(false);

  // Transaction Processing State
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [lastTransaction, setLastTransaction] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // History State
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyFilterCategory, setHistoryFilterCategory] = useState("ALL");
  const [historyFilterStatus, setHistoryFilterStatus] = useState("ALL");
  const [historySearch, setHistorySearch] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(15);
  const [historyYear, setHistoryYear] = useState(new Date().getFullYear());
  const [historyYears, setHistoryYears] = useState<number[]>([]);
  const [historyPagination, setHistoryPagination] = useState({
    total: 0,
    totalPages: 1,
  });
  const [checkingStatusRef, setCheckingStatusRef] = useState<string | null>(
    null
  );

  // Admin Import & Sync State
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any | null>(null);
  const [syncingCatalog, setSyncingCatalog] = useState<
    "digiflazz_api" | "local_cache" | null
  >(null);
  const [syncResult, setSyncResult] = useState<{
    success?: boolean;
    message?: string;
    error?: string;
    data?: {
      totalRows: number;
      importedCount: number;
      activeCount: number;
      inactiveCount: number;
      rejectedCount: number;
    };
  } | null>(null);

  useEffect(() => {
    if (selectedCategory === "PULSA" || selectedCategory === "PAKET_DATA") {
      const info = detectPhoneProvider(customerTarget);
      setAutoDetectedProvider(info.provider);
      if (info.provider !== "UNKNOWN") {
        setSelectedBrandFilter(info.provider);
      }
    }
  }, [customerTarget, selectedCategory]);

  const fetchProducts = async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch(
        `/api/topup/catalog?category=${selectedCategory}`
      );
      const json = await res.json();
      if (json.success) {
        setProducts(json.data);
      }
    } catch (err) {
      console.error("Fetch products failed:", err);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    setSelectedBrandFilter(
      selectedCategory === "EMONEY" && emoneyMode === "VARIABLE" ? "DANA" : "ALL"
    );
    setSelectedProduct(null);
    setInquiryResult(null);
    setInquiryError(null);
    setPlnSubscriber(null);
    setErrorMessage(null);
  }, [selectedCategory]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedBrandFilter !== "ALL") {
        if (p.brand.toUpperCase() !== selectedBrandFilter.toUpperCase()) {
          return false;
        }
      }

      if (selectedCategory === "EMONEY") {
        if (emoneyMode === "VARIABLE" && p.nominal_type !== "VARIABLE")
          return false;
        if (emoneyMode === "FIXED" && p.nominal_type !== "FIXED") return false;
      }

      if (searchProduct) {
        const q = searchProduct.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [
    products,
    selectedBrandFilter,
    searchProduct,
    selectedCategory,
    emoneyMode,
  ]);

  useEffect(() => {
    if (
      selectedCategory === "EMONEY" &&
      emoneyMode === "VARIABLE" &&
      selectedBrandFilter === "ALL"
    ) {
      const firstBrandProduct =
        products.find(
          (p) => p.category === "EMONEY" && p.nominal_type === "VARIABLE"
        ) || products.find((p) => p.category === "EMONEY");
      setSelectedBrandFilter(firstBrandProduct?.brand?.toUpperCase() || "DANA");
    }
  }, [selectedCategory, emoneyMode, selectedBrandFilter, products]);

  useEffect(() => {
    if (selectedCategory === "INTERNET_BILL") {
      const next =
        products.find((p) => p.category === "INTERNET_BILL") ?? null;
      if (selectedProduct?.id !== next?.id) {
        setSelectedProduct(next);
      }
    } else if (selectedCategory === "EMONEY" && emoneyMode === "VARIABLE") {
      const next = resolvedEmoney?.product ?? null;
      if (selectedProduct?.id !== next?.id) {
        setSelectedProduct(next);
      }
    } else if (
      selectedCategory === "EMONEY" &&
      emoneyMode === "FIXED" &&
      selectedProduct &&
      !filteredProducts.some((p) => p.id === selectedProduct.id)
    ) {
      setSelectedProduct(null);
    }
  }, [
    selectedCategory,
    products,
    emoneyMode,
    resolvedEmoney,
    filteredProducts,
    selectedProduct,
  ]);

  const handleCheckPln = async () => {
    if (!customerTarget || customerTarget.length < 10) {
      setErrorMessage("Masukkan minimal 10 digit nomor meter / ID PLN.");
      return;
    }
    setCheckingPln(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/topup/inquiries/pln", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_no: customerTarget }),
      });
      const json = await res.json();
      if (json.success) {
        setPlnSubscriber(json.data);
      } else {
        setErrorMessage(json.error || "ID PLN tidak ditemukan.");
        setPlnSubscriber(null);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Gagal memeriksa ID PLN.");
    } finally {
      setCheckingPln(false);
    }
  };

  const handleCheckBillInquiry = async () => {
    if (!customerTarget) {
      setInquiryError("Nomor atau ID tujuan wajib diisi.");
      setErrorMessage(null);
      return;
    }
    if (!selectedProduct) {
      setInquiryError("Pilih produk terlebih dahulu.");
      setErrorMessage(null);
      return;
    }

    setCheckingInquiry(true);
    setInquiryError(null);
    setErrorMessage(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch("/api/topup/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: selectedProduct.id,
          customer_target: customerTarget,
          amount:
            selectedProduct.category === "EMONEY" ? customAmount : undefined,
        }),
        signal: controller.signal,
      });
      const rawText = await res.text();
      let json: any = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {
        throw new Error(
          `Respons server tidak valid (HTTP ${res.status}). Silakan coba lagi.`
        );
      }
      if (res.ok && json?.success) {
        setInquiryResult(json.data);
        setInquiryError(null);
      } else {
        setInquiryError(json?.error || `Gagal melakukan inquiry tagihan (HTTP ${res.status}).`);
        setInquiryResult(null);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setInquiryError(
          "Koneksi timeout saat memeriksa inquiry. Silakan coba lagi."
        );
      } else {
        setInquiryError(err.message || "Gagal melakukan inquiry tagihan.");
      }
      setInquiryResult(null);
    } finally {
      clearTimeout(timeoutId);
      setCheckingInquiry(false);
    }
  };

  const handleProcessPrepaid = async () => {
    if (!selectedProduct || !customerTarget) return;

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/topup/transactions/prepaid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: selectedProduct.id,
          customer_target: customerTarget,
          idempotency_key: `idem-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 7)}`,
        }),
      });
      const json = await res.json();
      if (json.success || json.data?.reference) {
        setLastTransaction(json.data);
        setConfirmModalOpen(false);
        setReceiptModalOpen(true);
        setCustomerTarget("");
        setSelectedProduct(null);
        setPlnSubscriber(null);
      } else {
        setErrorMessage(json.error || "Transaksi gagal diproses.");
        setConfirmModalOpen(false);
      }
    } catch (err: any) {
      setErrorMessage(
        err.message || "Terjadi kesalahan saat memproses transaksi."
      );
      setConfirmModalOpen(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcessPostpaid = async () => {
    if (!inquiryResult) return;

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/topup/transactions/postpaid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiry_id: inquiryResult.inquiry_id,
          idempotency_key: `idem-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 7)}`,
        }),
      });
      const json = await res.json();
      if (json.success || json.data?.reference) {
        setLastTransaction(json.data);
        setConfirmModalOpen(false);
        setReceiptModalOpen(true);
        setInquiryResult(null);
        setCustomerTarget("");
      } else {
        setErrorMessage(json.error || "Pembayaran gagal diproses.");
        setConfirmModalOpen(false);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Terjadi kesalahan saat pembayaran.");
      setConfirmModalOpen(false);
    } finally {
      setIsProcessing(false);
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const params = new URLSearchParams({
        category: historyFilterCategory,
        status: historyFilterStatus,
        q: historySearch,
        year: String(historyYear),
        page: String(historyPage),
        limit: String(historyPageSize),
      });
      const res = await fetch(`/api/topup/transactions?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setHistoryList(json.data);
        setHistoryPagination(json.pagination);
      }
    } catch (err) {
      console.error("Fetch history failed:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeTab === "history") {
      fetchHistory();
    }
  }, [activeTab, historyFilterCategory, historyFilterStatus, historyPage, historyPageSize, historyYear]);

  useEffect(() => {
    fetch("/api/finance/book-years")
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setHistoryYears(json.data.years);
      })
      .catch(() => {});
  }, []);

  const handleCheckStatus = async (reference: string) => {
    setCheckingStatusRef(reference);
    try {
      const res = await fetch(
        `/api/topup/transactions/${reference}/status-check`,
        {
          method: "POST",
        }
      );
      const json = await res.json();
      if (json.success) {
        setHistoryList((prev) =>
          prev.map((item) =>
            item.reference === reference
              ? {
                  ...item,
                  status: json.data.status,
                  serial_number: json.data.serial_number,
                  token: json.data.token,
                  supplier_message: json.data.supplier_message,
                }
              : item
          )
        );
      }
    } catch (err) {
      console.error("Status check failed:", err);
    } finally {
      setCheckingStatusRef(null);
    }
  };

  const handleSyncFromDigiflazz = async (
    source: "digiflazz_api" | "local_cache"
  ) => {
    setSyncingCatalog(source);
    setSyncResult(null);
    try {
      const res = await fetch("/api/topup/catalog/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const json = await res.json();
      setSyncResult(json);
      if (json.success) {
        fetchProducts();
      }
    } catch (err: unknown) {
      setSyncResult({
        success: false,
        error:
          err instanceof Error ? err.message : "Gagal menyinkronkan katalog",
      });
    } finally {
      setSyncingCatalog(null);
    }
  };

  const handleUploadCsv = async () => {
    if (!csvFile) return;
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);
      const res = await fetch("/api/topup/catalog/import", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      setImportResult(json);
      if (json.success) {
        fetchProducts();
      }
    } catch (err: any) {
      setImportResult({ success: false, error: err.message });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Kasir PPOB · Transaksi Baru"
        description="Transaksi sekali beli untuk pulsa, paket data, e-money, token PLN, dan tagihan internet."
      />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as any)}
        className="w-full space-y-5"
      >
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="catalog">Katalog &amp; Kasir</TabsTrigger>
          <TabsTrigger value="history">Riwayat Transaksi</TabsTrigger>
          <TabsTrigger value="admin_import">Kelola Katalog</TabsTrigger>
        </TabsList>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <div className="flex items-center gap-2.5">
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Tutup pesan error"
              className="rounded-md p-1 text-rose-600 hover:bg-rose-100 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* TAB 1: KATALOG & KASIR */}
        <TabsContent value="catalog" className="mt-0 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
                    isSelected
                      ? "border-blue-600 bg-blue-50/60 ring-1 ring-blue-600"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {cat.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {cat.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Area */}
            <div className="lg:col-span-8 space-y-6">
              <Card>
                <CardContent className="space-y-4">
                  {(selectedCategory === "PULSA" ||
                    selectedCategory === "PAKET_DATA") && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="topup-target-hp">
                          Nomor Handphone Pelanggan
                        </Label>
                        {autoDetectedProvider !== "UNKNOWN" && (
                          <Badge
                            variant="outline"
                            className="bg-blue-50 text-blue-700 border-blue-200"
                          >
                            {PROVIDER_DETAILS[autoDetectedProvider].name}
                          </Badge>
                        )}
                      </div>

                      <div className="relative">
                        <Smartphone
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        <Input
                          id="topup-target-hp"
                          type="tel"
                          value={customerTarget}
                          onChange={(e) => setCustomerTarget(e.target.value)}
                          placeholder="081234567890"
                          className="pl-10 font-mono text-base"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-medium text-slate-500 mr-1">
                          Brand:
                        </span>
                        {[
                          "ALL",
                          "TELKOMSEL",
                          "INDOSAT",
                          "XL",
                          "AXIS",
                          "TRI",
                          "SMARTFREN",
                          "BYU",
                        ].map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setSelectedBrandFilter(b)}
                            className={cn(
                              "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                              selectedBrandFilter === b
                                ? "border-blue-600 bg-blue-600 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            )}
                          >
                            {b === "ALL"
                              ? "Semua"
                              : PROVIDER_DETAILS[b as PhoneProvider]?.name || b}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedCategory === "EMONEY" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {EMONEY_BRANDS.filter(
                          (b) => emoneyMode !== "VARIABLE" || b.id !== "ALL"
                        ).map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setSelectedBrandFilter(b.id);
                              setInquiryResult(null);
                              setInquiryError(null);
                            }}
                            className={cn(
                              "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                              selectedBrandFilter === b.id
                                ? "border-blue-600 bg-blue-600 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            )}
                          >
                            {b.name}
                          </button>
                        ))}
                      </div>

                      <div className="inline-flex rounded-lg bg-slate-100 p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEmoneyMode("VARIABLE");
                            if (selectedBrandFilter === "ALL") {
                              setSelectedBrandFilter("DANA");
                            }
                            setInquiryResult(null);
                            setInquiryError(null);
                          }}
                          className={cn(
                            "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                            emoneyMode === "VARIABLE"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          )}
                        >
                          Input / Bebas Nominal
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmoneyMode("FIXED");
                            setSelectedProduct(null);
                            setInquiryResult(null);
                            setInquiryError(null);
                          }}
                          className={cn(
                            "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                            emoneyMode === "FIXED"
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          )}
                        >
                          Nominal Tetap
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="topup-target-emoney">
                          Nomor Handphone Terdaftar E-Wallet
                        </Label>
                        <div className="relative">
                          <Wallet
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                            aria-hidden="true"
                          />
                          <Input
                            id="topup-target-emoney"
                            type="tel"
                            value={customerTarget}
                            onChange={(e) => {
                              setCustomerTarget(e.target.value);
                              setInquiryResult(null);
                              setInquiryError(null);
                            }}
                            placeholder="081288889999"
                            className="pl-10 font-mono text-base"
                          />
                        </div>
                      </div>

                      {emoneyMode === "VARIABLE" && (
                        <div className="space-y-3 pt-1">
                          <Label htmlFor="custom-amount">
                            Nominal Top-Up (Rp{" "}
                            {emoneyMinAmount.toLocaleString("id-ID")} - Rp{" "}
                            {emoneyMaxAmount.toLocaleString("id-ID")})
                          </Label>
                          <Input
                            id="custom-amount"
                            type="number"
                            value={customAmount}
                            onChange={(e) => {
                              setCustomAmount(Number(e.target.value));
                              setInquiryResult(null);
                              setInquiryError(null);
                            }}
                            step={emoneyStepAmount}
                            min={emoneyMinAmount}
                            max={emoneyMaxAmount}
                            className="font-mono text-base tabular-nums"
                          />

                          <div className="flex flex-wrap gap-1.5">
                            {emoneyQuickOptions.map((opt) => (
                              <button
                                key={opt.amount}
                                type="button"
                                onClick={() => {
                                  setCustomAmount(opt.amount);
                                  setInquiryResult(null);
                                  setInquiryError(null);
                                }}
                                className={cn(
                                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors",
                                  customAmount === opt.amount
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                )}
                              >
                                <span>
                                  Rp {opt.amount.toLocaleString("id-ID")}
                                </span>
                                {opt.fixedProduct && (
                                  <span
                                    className={cn(
                                      "rounded px-1 py-0.5 font-mono text-[10px]",
                                      customAmount === opt.amount
                                        ? "bg-white/20 text-white"
                                        : "bg-blue-50 text-blue-700"
                                    )}
                                  >
                                    {opt.fixedProduct.sku}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                            {selectedProduct ? (
                              selectedProduct.flow_type === "PREPAID" ? (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span>
                                    Produk aktif:{" "}
                                    <strong className="text-slate-900">
                                      {selectedProduct.name}
                                    </strong>{" "}
                                    <span className="font-mono text-slate-500">
                                      ({selectedProduct.sku})
                                    </span>{" "}
                                    •{" "}
                                    <span className="font-medium text-blue-700">
                                      Nominal Tetap (Prabayar)
                                    </span>
                                  </span>
                                  <span className="font-semibold text-emerald-700 tabular-nums">
                                    Rp{" "}
                                    {Number(
                                      selectedProduct.catalog_price
                                    ).toLocaleString("id-ID")}
                                  </span>
                                </div>
                              ) : (
                                <span>
                                  Produk aktif:{" "}
                                  <strong className="text-slate-900">
                                    {selectedProduct.name}
                                  </strong>{" "}
                                  <span className="font-mono text-slate-500">
                                    ({selectedProduct.sku})
                                  </span>{" "}
                                  •{" "}
                                  <span className="font-medium text-amber-700">
                                    Bebas Nominal (Inquiry)
                                  </span>
                                </span>
                              )
                            ) : (
                              <span className="text-amber-700 font-medium">
                                Tidak ada SKU nominal tetap maupun bebas nominal
                                aktif untuk brand {selectedBrandFilter}. Silakan
                                pilih brand lain atau gunakan mode Nominal
                                Tetap.
                              </span>
                            )}
                          </div>

                          {requiresInquiry && (
                            <>
                              <Button
                                onClick={handleCheckBillInquiry}
                                disabled={
                                  checkingInquiry ||
                                  !customerTarget ||
                                  !selectedProduct ||
                                  !Number.isFinite(customAmount) ||
                                  customAmount <= 0
                                }
                                className="w-full"
                              >
                                {checkingInquiry ? (
                                  <RefreshCw
                                    className="h-4 w-4 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ShieldCheck
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                )}
                                {checkingInquiry
                                  ? "Memeriksa ke Digiflazz..."
                                  : "Cek Biaya & Inquiry E-Money"}
                              </Button>

                              {inquiryError && (
                                <div
                                  role="alert"
                                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
                                >
                                  <AlertCircle
                                    className="h-4 w-4 shrink-0 mt-0.5 text-rose-600"
                                    aria-hidden="true"
                                  />
                                  <span>{inquiryError}</span>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {selectedCategory === "PLN_TOKEN" && (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="topup-target-pln">
                          Nomor Meter / ID Pelanggan PLN
                        </Label>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Zap
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                              aria-hidden="true"
                            />
                            <Input
                              id="topup-target-pln"
                              type="text"
                              value={customerTarget}
                              onChange={(e) =>
                                setCustomerTarget(e.target.value)
                              }
                              placeholder="530000000001 (11-12 Digit)"
                              className="pl-10 font-mono text-base"
                            />
                          </div>
                          <Button
                            onClick={handleCheckPln}
                            disabled={checkingPln || !customerTarget}
                            variant="outline"
                            className="shrink-0"
                          >
                            {checkingPln ? (
                              <RefreshCw
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Search className="h-4 w-4" aria-hidden="true" />
                            )}
                            Cek Pelanggan
                          </Button>
                        </div>
                      </div>

                      {plnSubscriber && (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                          <div>
                            <p className="text-xs font-medium text-emerald-700">
                              Pelanggan Terverifikasi
                            </p>
                            <p className="text-sm font-semibold text-slate-900">
                              {plnSubscriber.name || "Pelanggan PLN"}
                            </p>
                            {plnSubscriber.segment_power && (
                              <p className="text-xs text-slate-600">
                                {plnSubscriber.segment_power}
                              </p>
                            )}
                          </div>
                          <StatusBadge status="SUCCESS" label="Valid" />
                        </div>
                      )}
                    </div>
                  )}

                  {selectedCategory === "INTERNET_BILL" && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="topup-target-inet">
                          Nomor / ID Pelanggan IndiHome / Speedy
                        </Label>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Globe
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                              aria-hidden="true"
                            />
                            <Input
                              id="topup-target-inet"
                              type="text"
                              value={customerTarget}
                              onChange={(e) => {
                                setCustomerTarget(e.target.value);
                                setInquiryResult(null);
                                setInquiryError(null);
                              }}
                              placeholder="123456789012"
                              className="pl-10 font-mono text-base"
                            />
                          </div>
                          <Button
                            onClick={handleCheckBillInquiry}
                            disabled={
                              checkingInquiry ||
                              !customerTarget ||
                              !selectedProduct
                            }
                            variant="outline"
                            className="shrink-0"
                          >
                            {checkingInquiry ? (
                              <RefreshCw
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Search className="h-4 w-4" aria-hidden="true" />
                            )}
                            {checkingInquiry
                              ? "Memeriksa ke Digiflazz..."
                              : "Cek Tagihan"}
                          </Button>
                        </div>
                      </div>

                      {inquiryError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
                        >
                          <AlertCircle
                            className="h-4 w-4 shrink-0 mt-0.5 text-rose-600"
                            aria-hidden="true"
                          />
                          <span>{inquiryError}</span>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {inquiryResult && (
                <Card>
                  <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between gap-4">
                    <div>
                      <CardTitle className="text-base">
                        {inquiryResult.customer_name || "Pelanggan"}
                      </CardTitle>
                      <CardDescription className="font-mono text-xs">
                        ID: {inquiryResult.customer_target} • Ref:{" "}
                        {inquiryResult.supplier_ref_id}
                      </CardDescription>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total Tagihan</p>
                      <p className="text-xl font-bold text-emerald-700 tabular-nums">
                        Rp{" "}
                        {Number(inquiryResult.final_price).toLocaleString(
                          "id-ID"
                        )}
                      </p>
                    </div>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Biaya Admin</p>
                      <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                        Rp{" "}
                        {Number(inquiryResult.admin_fee).toLocaleString(
                          "id-ID"
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Periode Tagihan</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {inquiryResult.bill_period || "-"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Batas Waktu</p>
                      <p className="mt-1 font-semibold text-amber-700">
                        15 Menit
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Status</p>
                      <p className="mt-1 font-semibold text-emerald-700">
                        Siap Dibayar
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {selectedCategory !== "INTERNET_BILL" &&
                !(
                  selectedCategory === "EMONEY" && emoneyMode === "VARIABLE"
                ) && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                          Pilihan Nominal Produk
                        </h2>
                        <Badge variant="secondary" className="tabular-nums">
                          {filteredProducts.length} Produk
                        </Badge>
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search
                          className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        <Input
                          type="text"
                          value={searchProduct}
                          onChange={(e) => setSearchProduct(e.target.value)}
                          placeholder="Cari nominal atau SKU..."
                          className="pl-9 h-9"
                        />
                      </div>
                    </div>

                    {loadingProducts ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {Array.from({ length: 6 }).map((_, i) => (
                          <Skeleton key={i} className="h-28 rounded-xl" />
                        ))}
                      </div>
                    ) : filteredProducts.length === 0 ? (
                      <Card>
                        <CardContent className="p-0">
                          <EmptyState
                            icon={AlertCircle}
                            title="Tidak ada produk yang sesuai"
                            description="Ubah filter brand atau kata kunci pencarian."
                          />
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {filteredProducts.map((p) => {
                          const isSelected = selectedProduct?.id === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSelectedProduct(p);
                                setInquiryResult(null);
                                setInquiryError(null);
                              }}
                              className={cn(
                                "flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-colors",
                                isSelected
                                  ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                              )}
                            >
                              <div className="space-y-1">
                                <p className="text-sm font-semibold text-slate-900 line-clamp-1">
                                  {p.name}
                                </p>
                                <p className="text-xs text-slate-500 line-clamp-2">
                                  {p.description || p.sku}
                                </p>
                              </div>

                              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {p.sku}
                                </span>
                                <span className="text-sm font-bold text-slate-900 tabular-nums">
                                  Rp{" "}
                                  {Number(p.catalog_price).toLocaleString(
                                    "id-ID"
                                  )}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
            </div>

            {/* Right Area: Order Summary */}
            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <Card>
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="flex items-center gap-2 text-base">
                    Ringkasan Kasir
                  </CardTitle>
                  <CardDescription>
                    Konfirmasi detail sebelum eksekusi.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Layanan</span>
                      <span className="font-medium text-slate-900 text-right">
                        {
                          CATEGORIES.find((c) => c.id === selectedCategory)
                            ?.name
                        }
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Nomor Tujuan</span>
                      <span className="font-mono font-semibold text-blue-700">
                        {customerTarget || "-"}
                      </span>
                    </div>

                    {selectedCategory === "PLN_TOKEN" && plnSubscriber && (
                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">Pelanggan</span>
                        <span className="font-medium text-slate-900 text-right truncate max-w-[160px]">
                          {plnSubscriber.name}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Item Produk</span>
                      <span className="font-medium text-slate-900 text-right truncate max-w-[180px]">
                        {selectedProduct?.name || inquiryResult?.category || "-"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Kode SKU</span>
                      <span className="font-mono text-xs font-medium text-slate-700">
                        {selectedProduct?.sku || inquiryResult?.sku || "-"}
                      </span>
                    </div>

                    <div className="border-t border-slate-100 pt-2.5 flex justify-between gap-3">
                      <span className="text-slate-500">Harga / Tagihan</span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        Rp{" "}
                        {inquiryResult
                          ? Number(inquiryResult.final_price).toLocaleString(
                              "id-ID"
                            )
                          : selectedProduct
                          ? Number(
                              selectedProduct.catalog_price
                            ).toLocaleString("id-ID")
                          : "0"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Biaya Layanan</span>
                      <span className="font-medium text-emerald-700 tabular-nums">
                        Rp 0 (HPP)
                      </span>
                    </div>

                    <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Total Bayar
                      </span>
                      <span className="text-xl font-bold text-emerald-700 tabular-nums">
                        Rp{" "}
                        {inquiryResult
                          ? Number(inquiryResult.final_price).toLocaleString(
                              "id-ID"
                            )
                          : selectedProduct
                          ? Number(
                              selectedProduct.catalog_price
                            ).toLocaleString("id-ID")
                          : "0"}
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={() => setConfirmModalOpen(true)}
                    disabled={
                      isProcessing ||
                      !customerTarget ||
                      (requiresInquiry ? !inquiryResult : !selectedProduct)
                    }
                    className="w-full"
                  >
                    <span>Proses Transaksi</span>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: RIWAYAT TRANSAKSI TOPUP */}
        <TabsContent value="history" className="mt-0 space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <div className="relative flex-1">
                  <Search
                    className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (historyPage === 1) fetchHistory();
                        else setHistoryPage(1);
                      }
                    }}
                    placeholder="Cari nomor, referensi, atau serial..."
                    className="pl-10"
                  />
                </div>

                <BookYearSelect
                  id="topup-history-year"
                  year={historyYear}
                  years={historyYears}
                  onChange={(year) => {
                    setHistoryYear(year);
                    setHistoryPage(1);
                  }}
                />

                <select
                  value={historyFilterCategory}
                  onChange={(e) => {
                    setHistoryFilterCategory(e.target.value);
                    setHistoryPage(1);
                  }}
                  aria-label="Filter kategori topup"
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="ALL">Semua Kategori</option>
                  <option value="PULSA">Pulsa</option>
                  <option value="PAKET_DATA">Paket Data</option>
                  <option value="EMONEY">E-Money</option>
                  <option value="PLN_TOKEN">Token PLN</option>
                  <option value="INTERNET_BILL">IndiHome</option>
                </select>

                <select
                  value={historyFilterStatus}
                  onChange={(e) => {
                    setHistoryFilterStatus(e.target.value);
                    setHistoryPage(1);
                  }}
                  aria-label="Filter status topup"
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="SUCCESS">Berhasil</option>
                  <option value="PENDING">Pending</option>
                  <option value="FAILED">Gagal</option>
                </select>
              </div>

              <Button onClick={fetchHistory} variant="outline">
                <RefreshCw
                  className={cn("h-4 w-4", loadingHistory && "animate-spin")}
                  aria-hidden="true"
                />
                Segarkan
              </Button>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-6">Referensi &amp; Waktu</TableHead>
                      <TableHead>Layanan &amp; Produk</TableHead>
                      <TableHead>Nomor Tujuan</TableHead>
                      <TableHead className="text-right">Harga Final</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead>Serial / Token</TableHead>
                      <TableHead className="text-right pr-6">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingHistory ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={7} className="px-6 py-4">
                            <Skeleton className="h-8 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : historyList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="p-0">
                          <EmptyState
                            icon={Receipt}
                            title="Belum ada transaksi topup"
                            description="Transaksi yang diproses melalui kasir akan muncul di sini."
                          />
                        </TableCell>
                      </TableRow>
                    ) : (
                      historyList.map((item) => {
                        const isPending =
                          item.status === "PENDING" ||
                          item.status === "SUBMITTED";

                        return (
                          <TableRow key={item.reference}>
                            <TableCell className="pl-6">
                              <p className="font-mono text-xs font-semibold text-slate-900">
                                {item.reference}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {new Date(item.created_at).toLocaleString(
                                  "id-ID",
                                  {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  }
                                )}
                              </p>
                            </TableCell>

                            <TableCell>
                              <p className="font-medium text-slate-900">
                                {item.product_snapshot?.name || item.category}
                              </p>
                              <Badge variant="secondary" className="mt-1">
                                {item.category}
                              </Badge>
                            </TableCell>

                            <TableCell className="font-mono text-sm font-medium text-slate-800">
                              {item.customer_target}
                            </TableCell>

                            <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                              Rp{" "}
                              {Number(item.final_price).toLocaleString("id-ID")}
                            </TableCell>

                            <TableCell className="text-center">
                              <div className="inline-flex flex-col items-center gap-1">
                                <StatusBadge status={item.status} />
                                {item.status === "FAILED" &&
                                  item.supplier_message && (
                                    <span
                                      className="text-[11px] text-rose-600 max-w-[140px] truncate"
                                      title={item.supplier_message}
                                    >
                                      {item.supplier_message}
                                    </span>
                                  )}
                              </div>
                            </TableCell>

                            <TableCell className="font-mono text-xs text-slate-700">
                              {item.token ? (
                                <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">
                                  {item.token}
                                </span>
                              ) : item.serial_number ? (
                                item.serial_number
                              ) : (
                                "—"
                              )}
                            </TableCell>

                            <TableCell className="text-right pr-6">
                              <div className="flex items-center justify-end gap-2">
                                {isPending && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      handleCheckStatus(item.reference)
                                    }
                                    disabled={
                                      checkingStatusRef === item.reference
                                    }
                                  >
                                    <RefreshCw
                                      className={cn(
                                        "h-3.5 w-3.5",
                                        checkingStatusRef === item.reference &&
                                          "animate-spin"
                                      )}
                                      aria-hidden="true"
                                    />
                                    Cek
                                  </Button>
                                )}

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setLastTransaction(item);
                                    setReceiptModalOpen(true);
                                  }}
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

              {!loadingHistory && (
                <TablePagination
                  currentPage={historyPage}
                  totalPages={historyPagination.totalPages || 1}
                  totalItems={historyPagination.total}
                  pageSize={historyPageSize}
                  pageSizeOptions={[15, 30, 50, 100]}
                  onPageChange={setHistoryPage}
                  onPageSizeChange={(size) => {
                    setHistoryPageSize(size);
                    setHistoryPage(1);
                  }}
                  itemLabel="transaksi"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: KELOLA KATALOG */}
        <TabsContent value="admin_import" className="mt-0">
          <div className="max-w-2xl space-y-6">
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="flex items-center gap-2">
                  Sinkronisasi Otomatis dari Digiflazz
                </CardTitle>
                <CardDescription>
                  Ambil daftar harga terbaru dari Digiflazz dan perbarui katalog Pulsa, Paket Data, E-Money, serta Token PLN secara otomatis. Produk pascabayar (IndiHome &amp; E-Money Bebas Nominal) tetap dipertahankan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Button
                    onClick={() => handleSyncFromDigiflazz("digiflazz_api")}
                    disabled={syncingCatalog !== null}
                    className="flex-1"
                  >
                    <RefreshCw
                      className={cn(
                        "h-4 w-4",
                        syncingCatalog === "digiflazz_api" && "animate-spin"
                      )}
                      aria-hidden="true"
                    />
                    {syncingCatalog === "digiflazz_api"
                      ? "Menyinkronkan..."
                      : "Sinkronkan dari Digiflazz"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleSyncFromDigiflazz("local_cache")}
                    disabled={syncingCatalog !== null}
                    className="flex-1"
                  >
                    {syncingCatalog === "local_cache"
                      ? "Memproses..."
                      : "Sinkronkan dari Daftar Harga Tersimpan"}
                  </Button>
                </div>

                {syncResult && (
                  <div
                    role={syncResult.success ? "status" : "alert"}
                    className={cn(
                      "rounded-xl border p-4 text-sm",
                      syncResult.success
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    )}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <span>
                        {syncResult.message ||
                          syncResult.error ||
                          (syncResult.success
                            ? "Sinkronisasi Berhasil"
                            : "Sinkronisasi Gagal")}
                      </span>
                    </div>
                    {syncResult.data && (
                      <div className="mt-2 flex flex-wrap gap-4 text-xs tabular-nums">
                        <span>Total: {syncResult.data.totalRows}</span>
                        <span>
                          Tersinkron: {syncResult.data.importedCount}
                        </span>
                        <span>Aktif: {syncResult.data.activeCount}</span>
                        <span>
                          Nonaktif/Gangguan: {syncResult.data.inactiveCount}
                        </span>
                        <span>Diabaikan: {syncResult.data.rejectedCount}</span>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="flex items-center gap-2">
                  Impor &amp; Sinkronisasi Katalog Topup
                </CardTitle>
                <CardDescription>
                  Unggah file CSV atau TSV katalog produk topup sesuai skema daftar-produk.csv.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Pilih File CSV Katalog
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Mendukung delimiter koma atau tab (.csv, .tsv, .txt)
                    </p>
                  </div>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                    className="mx-auto block text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-slate-200 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
                  />
                </div>

                <Button
                  onClick={handleUploadCsv}
                  disabled={!csvFile || importing}
                  className="w-full"
                >
                  {importing ? (
                    <RefreshCw
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Upload className="h-4 w-4" aria-hidden="true" />
                  )}
                  {importing
                    ? "Mengimpor Data..."
                    : "Unggah & Proses Katalog"}
                </Button>

                {importResult && (
                  <div
                    role={importResult.success ? "status" : "alert"}
                    className={cn(
                      "rounded-xl border p-4 text-sm",
                      importResult.success
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    )}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <span>
                        {importResult.message ||
                          (importResult.success
                            ? "Impor Berhasil"
                            : "Impor Gagal")}
                      </span>
                    </div>
                    {importResult.data && (
                      <div className="mt-2 flex flex-wrap gap-4 text-xs tabular-nums">
                        <span>Total: {importResult.data.totalRows} baris</span>
                        <span>
                          Diterima: {importResult.data.acceptedCount}
                        </span>
                        <span>
                          Diabaikan: {importResult.data.rejectedCount}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Confirmation Dialog */}
      <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi Transaksi</DialogTitle>
            <DialogDescription>
              Pastikan nomor tujuan dan nominal sudah benar sebelum mengirim ke supplier.
            </DialogDescription>
          </DialogHeader>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Layanan</span>
              <span className="font-medium text-slate-900">
                {selectedCategory}
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Nomor Tujuan</span>
              <span className="font-mono font-semibold text-blue-700">
                {customerTarget}
              </span>
            </div>
            {inquiryResult?.customer_name && (
              <div className="flex justify-between py-2.5">
                <span className="text-slate-500">Pelanggan</span>
                <span className="font-medium text-slate-900">
                  {inquiryResult.customer_name}
                </span>
              </div>
            )}
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Produk</span>
              <span className="font-medium text-slate-900 text-right max-w-[200px] truncate">
                {selectedProduct?.name || inquiryResult?.category || "-"}
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Kode SKU</span>
              <span className="font-mono text-xs font-medium text-slate-700">
                {selectedProduct?.sku || inquiryResult?.sku || "-"}
              </span>
            </div>
            <div className="flex justify-between py-3">
              <span className="font-semibold text-slate-900">Total Bayar</span>
              <span className="text-base font-bold text-emerald-700 tabular-nums">
                Rp{" "}
                {inquiryResult
                  ? Number(inquiryResult.final_price).toLocaleString("id-ID")
                  : selectedProduct
                  ? Number(selectedProduct.catalog_price).toLocaleString(
                      "id-ID"
                    )
                  : "0"}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              onClick={
                requiresInquiry ? handleProcessPostpaid : handleProcessPrepaid
              }
              disabled={isProcessing}
            >
              {isProcessing ? (
                <RefreshCw
                  className="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              {isProcessing ? "Memproses..." : "Ya, Bayar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TopupReceiptModal
        open={receiptModalOpen}
        onOpenChange={setReceiptModalOpen}
        transaction={lastTransaction}
      />
    </div>
  );
}
