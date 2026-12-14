"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ReceiptModal } from "@/components/receipt-modal";
import {
  roundUpToThousand,
  type DueState,
} from "@/lib/recurring-helper";
import {
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Search,
  FolderKanban,
  Plus,
  Play,
  Eye,
  Pencil,
  Power,
  PowerOff,
  CheckSquare,
  PlayCircle,
  PauseCircle,
  ListRestart,
  Loader2,
  Star,
  Check,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  GroupManagerDialog,
  type RecurringGroup,
  type RecurringProduct,
} from "./group-manager-dialog";
import {
  TargetFormDialog,
  type RecurringTarget,
} from "./target-form-dialog";

const RECOMMENDED_SKUS = new Set(["telkom5gb", "TD305"]);

const DUE_STATE_BADGE: Record<
  DueState,
  { label: string; classes: string }
> = {
  OVERDUE: {
    label: "Jatuh Tempo",
    classes: "bg-rose-50 text-rose-700 border-rose-200",
  },
  DUE_SOON: {
    label: "Mendekati",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
  },
  ON_TRACK: {
    label: "Terjadwal",
    classes: "bg-blue-50 text-blue-700 border-blue-200",
  },
  PAID_THIS_MONTH: {
    label: "Lunas Bulan Ini",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  NO_SCHEDULE: {
    label: "Fleksibel",
    classes: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

function mapReceiptStatus(raw: unknown): "success" | "pending" | "failed" {
  const s = String(raw ?? "").toUpperCase().trim();
  if (s === "SUCCESS" || s === "SUKSES" || s === "00") return "success";
  if (s === "PENDING" || s === "PROSES" || s === "03") return "pending";
  return "failed";
}

export function RecurringClient() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  // Data state
  const [groups, setGroups] = useState<RecurringGroup[]>([]);
  const [targets, setTargets] = useState<RecurringTarget[]>([]);
  const [products, setProducts] = useState<RecurringProduct[]>([]);
  const [monthlySpending, setMonthlySpending] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [selectedGroupId, setSelectedGroupId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>(
    () => searchParams.get("q") || ""
  );
  const [showInactive, setShowInactive] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null) {
      setSearch(qParam);
    }
  }, [searchParams]);

  // Modals
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [targetDialogOpen, setTargetDialogOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<RecurringTarget | null>(
    null
  );

  // Per-row SKU changer dialog
  const [skuEditTarget, setSkuEditTarget] = useState<RecurringTarget | null>(
    null
  );
  const [skuEditSearch, setSkuEditSearch] = useState("");
  const [savingRowSku, setSavingRowSku] = useState(false);

  // Single execution ("Isi Sekarang") dialog
  const [executeTarget, setExecuteTarget] = useState<RecurringTarget | null>(
    null
  );
  const [executeSku, setExecuteSku] = useState<string>("telkom5gb");
  const [executeSkuSearch, setExecuteSkuSearch] = useState("");
  const [executingSingle, setExecutingSingle] = useState(false);
  const [checkingTargetId, setCheckingTargetId] = useState<number | null>(null);

  // Deactivate / Activate confirm
  const [toggleActiveTarget, setToggleActiveTarget] =
    useState<RecurringTarget | null>(null);
  const [togglingActive, setTogglingActive] = useState(false);

  // Receipt Modal state
  const [receiptModal, setReceiptModal] = useState<{
    open: boolean;
    status: "success" | "pending" | "failed";
    title: string;
    message: string;
    sn?: string;
    ref_id?: string;
    price?: number;
    raw_response?: unknown;
    station_name?: string;
    customer_no?: string;
    created_at?: string;
    group_name?: string;
    product_name?: string;
    sku?: string;
  }>({
    open: false,
    status: "success",
    title: "",
    message: "",
  });

  // Bulk Execution state
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkInterval, setBulkInterval] = useState(10);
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

  const fetchAllData = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const now = new Date();
        const month = now.getMonth() + 1;
        const year = now.getFullYear();
        const targetsUrl = showInactive
          ? "/api/recurring/targets?include_inactive=1"
          : "/api/recurring/targets";

        const [groupsRes, targetsRes, productsRes, reportRes] =
          await Promise.all([
            fetch("/api/recurring/groups"),
            fetch(targetsUrl),
            fetch("/api/recurring/products"),
            fetch(
              `/api/finance/report?month=${month}&year=${year}&scope=recurring`
            ),
          ]);

        const [groupsJson, targetsJson, productsJson, reportJson] =
          await Promise.all([
            groupsRes.json().catch(() => ({})),
            targetsRes.json().catch(() => ({})),
            productsRes.json().catch(() => ({})),
            reportRes.json().catch(() => ({})),
          ]);

        if (groupsRes.ok && groupsJson.success !== false) {
          setGroups(Array.isArray(groupsJson.data) ? groupsJson.data : []);
        }

        if (targetsRes.ok && targetsJson.success !== false) {
          const list: RecurringTarget[] = Array.isArray(targetsJson.data)
            ? targetsJson.data
            : [];
          setTargets(list);
          // Prune selected IDs that are no longer active or present
          setSelectedIds((prev) =>
            prev.filter((id) =>
              list.some((t) => t.id === id && Boolean(t.is_active))
            )
          );
        } else if (!targetsRes.ok) {
          toast({
            title: "Gagal Memuat Target",
            description:
              targetsJson.error || "Tidak dapat mengambil daftar target berkala.",
            variant: "error",
          });
        }

        if (productsRes.ok && productsJson.success !== false) {
          setProducts(
            Array.isArray(productsJson.data) ? productsJson.data : []
          );
        }

        if (reportRes.ok && reportJson.success !== false) {
          const recTotal = Number(
            reportJson.data?.summary?.recurring ??
              reportJson.data?.summary?.total ??
              0
          );
          setMonthlySpending(Number.isFinite(recTotal) ? recTotal : 0);
        }
      } catch {
        toast({
          title: "Kesalahan Koneksi",
          description: "Gagal memuat data layanan berkala dari server.",
          variant: "error",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showInactive, toast]
  );

  useEffect(() => {
    fetchAllData(false);
  }, [fetchAllData]);

  // Product lookup map
  const productMap = useMemo(() => {
    const map = new Map<string, RecurringProduct>();
    for (const p of products) {
      map.set(p.buyer_sku_code, p);
    }
    return map;
  }, [products]);

  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      const aRec = RECOMMENDED_SKUS.has(a.buyer_sku_code) ? 0 : 1;
      const bRec = RECOMMENDED_SKUS.has(b.buyer_sku_code) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return Number(a.price || 0) - Number(b.price || 0);
    });
  }, [products]);

  // Stats calculated over active targets
  const stats = useMemo(() => {
    const activeTargets = targets.filter((t) => Boolean(t.is_active));
    const totalActive = activeTargets.length;
    const paidCount = activeTargets.filter(
      (t) => t.monthly_status === "SUCCESS"
    ).length;
    const unfilledTargets = activeTargets.filter(
      (t) => t.monthly_status !== "SUCCESS"
    );
    const overdueCount = unfilledTargets.filter(
      (t) => t.due_state === "OVERDUE"
    ).length;
    const dueSoonCount = unfilledTargets.filter(
      (t) => t.due_state === "DUE_SOON"
    ).length;

    return {
      totalActive,
      paidCount,
      unfilledCount: unfilledTargets.length,
      overdueCount,
      dueSoonCount,
      activeGroupCount: groups.filter((g) => Boolean(g.is_active)).length,
    };
  }, [targets, groups]);

  // Filtered targets
  const filteredTargets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return targets.filter((t) => {
      if (!showInactive && !t.is_active) return false;
      if (
        selectedGroupId !== "ALL" &&
        String(t.group_id) !== selectedGroupId
      ) {
        return false;
      }

      if (statusFilter === "UNFILLED") {
        if (t.monthly_status === "SUCCESS") return false;
      } else if (statusFilter === "DUE") {
        if (t.due_state !== "OVERDUE" && t.due_state !== "DUE_SOON") {
          return false;
        }
      } else if (statusFilter === "SUCCESS") {
        if (t.monthly_status !== "SUCCESS") return false;
      } else if (statusFilter === "PENDING") {
        if (t.monthly_status !== "PENDING") return false;
      } else if (statusFilter === "FAILED") {
        if (t.monthly_status !== "FAILED") return false;
      }

      if (q) {
        const hay = [
          t.nama_lokasi,
          t.customer_no,
          t.default_sku,
          t.product_name || "",
          t.group_name || "",
          t.pic_name || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [targets, showInactive, selectedGroupId, statusFilter, search]);

  const pagination = usePagination(filteredTargets, 10);

  const filteredActiveTargets = useMemo(
    () => filteredTargets.filter((t) => Boolean(t.is_active)),
    [filteredTargets]
  );

  // Selection handlers
  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = (checked: boolean) => {
    if (checked) {
      setSelectedIds(filteredActiveTargets.map((t) => t.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectUnfilledThisMonth = () => {
    const ids = filteredActiveTargets
      .filter((t) => t.monthly_status !== "SUCCESS")
      .map((t) => t.id);

    if (ids.length === 0) {
      toast({
        title: "Semua Target Sudah Terisi",
        description:
          "Tidak ada target aktif yang belum diisi bulan ini pada filter saat ini.",
        variant: "info",
      });
      return;
    }

    setSelectedIds(ids);
    toast({
      title: "Target Dipilih",
      description: `${ids.length} target yang belum terisi bulan ini dipilih untuk transaksi massal.`,
      variant: "success",
    });
  };

  // Per-row SKU change
  const handleOpenSkuEdit = (target: RecurringTarget) => {
    setSkuEditTarget(target);
    setSkuEditSearch("");
  };

  const handleSaveRowSku = async (newSku: string) => {
    if (!skuEditTarget) return;
    setSavingRowSku(true);
    try {
      const res = await fetch(`/api/recurring/targets/${skuEditTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ default_sku: newSku }),
      });
      const json = await res.json();
      if (res.ok && json.success !== false) {
        toast({
          title: "SKU Baris Diperbarui",
          description: `SKU default untuk "${skuEditTarget.nama_lokasi}" diubah menjadi ${newSku}.`,
          variant: "success",
        });
        setSkuEditTarget(null);
        fetchAllData(true);
      } else {
        toast({
          title: "Gagal Mengubah SKU",
          description: json.error || "Tidak dapat memperbarui SKU target.",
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
      setSavingRowSku(false);
    }
  };

  // Single Transaction ("Isi Sekarang")
  const handleOpenExecute = (target: RecurringTarget) => {
    setExecuteTarget(target);
    setExecuteSku(target.default_sku || "telkom5gb");
    setExecuteSkuSearch("");
  };

  const handleConfirmExecuteSingle = async () => {
    if (!executeTarget) return;
    setExecutingSingle(true);
    const chosenSku = executeSku || executeTarget.default_sku;
    const prod = productMap.get(chosenSku);

    try {
      const res = await fetch("/api/trx/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_id: executeTarget.id,
          sku: chosenSku,
        }),
      });
      const json = await res.json();

      if (res.ok && json.success) {
        const data = json.data || {};
        const status = mapReceiptStatus(
          data.rc === "00"
            ? "SUCCESS"
            : data.rc === "03"
            ? "PENDING"
            : json.status || data.status || (data.rc ? "FAILED" : "PENDING")
        );

        setExecuteTarget(null);
        setReceiptModal({
          open: true,
          status,
          title:
            status === "success"
              ? "Transaksi Berhasil"
              : status === "pending"
              ? "Transaksi Diproses"
              : "Transaksi Gagal",
          message:
            data.message ||
            json.message ||
            (status === "success"
              ? "Paket layanan berkala berhasil diproses."
              : status === "pending"
              ? "Transaksi sedang diproses oleh provider."
              : "Transaksi gagal diproses."),
          sn: data.sn || json.sn_ref,
          ref_id: json.ref_id,
          price: Number(data.price ?? json.price ?? prod?.price ?? 0),
          raw_response: json,
          station_name: executeTarget.nama_lokasi,
          customer_no: executeTarget.customer_no,
          created_at: json.created_at || new Date().toISOString(),
          group_name: executeTarget.group_name,
          product_name: prod?.product_name || executeTarget.product_name || undefined,
          sku: chosenSku,
        });
        fetchAllData(true);
      } else {
        setExecuteTarget(null);
        setReceiptModal({
          open: true,
          status: "failed",
          title: "Gagal Mengirim Transaksi",
          message:
            json.error || "Terjadi kesalahan saat memproses transaksi.",
          raw_response: json,
          station_name: executeTarget.nama_lokasi,
          customer_no: executeTarget.customer_no,
          group_name: executeTarget.group_name,
          product_name: prod?.product_name || executeTarget.product_name || undefined,
          sku: chosenSku,
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Tidak dapat menghubungi server transaksi.",
        variant: "error",
      });
    } finally {
      setExecutingSingle(false);
    }
  };

  // Check Status / Open Receipt
  const handleCheckStatusOrReceipt = async (target: RecurringTarget) => {
    setCheckingTargetId(target.id);
    try {
      const res = await fetch(
        `/api/trx/check-status?type=RECURRING&target_id=${target.id}`
      );
      const json = await res.json();

      if (res.ok && json.success) {
        const data = json.data || {};
        const trxRow = json.trx || {};
        const trxStatus = mapReceiptStatus(
          json.status ||
            (data.rc === "00"
              ? "SUCCESS"
              : data.rc === "03"
              ? "PENDING"
              : data.status)
        );
        const trxSku = trxRow.sku || target.default_sku;
        const prod = productMap.get(trxSku);

        setReceiptModal({
          open: true,
          status: trxStatus,
          title:
            trxStatus === "success"
              ? "Transaksi Berhasil"
              : trxStatus === "pending"
              ? "Transaksi Diproses"
              : "Transaksi Gagal",
          message:
            data.message ||
            trxRow.message ||
            (trxStatus === "success"
              ? "Transaksi sukses."
              : trxStatus === "pending"
              ? "Masih diproses di supplier."
              : "Transaksi gagal."),
          sn: data.sn || trxRow.sn_ref || "",
          ref_id: json.ref_id,
          price: Number(data.price ?? trxRow.price ?? 0),
          raw_response: json,
          station_name: trxRow.lokasi_snapshot || target.nama_lokasi,
          customer_no: trxRow.customer_no || target.customer_no,
          created_at: trxRow.created_at || target.last_trx_at || undefined,
          group_name: trxRow.group_name_snapshot || target.group_name,
          product_name:
            trxRow.product_name_snapshot ||
            prod?.product_name ||
            target.product_name ||
            undefined,
          sku: trxSku,
        });
        fetchAllData(true);
      } else {
        toast({
          title: "Gagal Memeriksa Status",
          description:
            json.error || "Riwayat transaksi target tidak ditemukan.",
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
      setCheckingTargetId(null);
    }
  };

  // Deactivate / Activate Target
  const handleConfirmToggleActive = async () => {
    if (!toggleActiveTarget) return;
    const isCurrentlyActive = Boolean(toggleActiveTarget.is_active);
    setTogglingActive(true);
    try {
      const res = await fetch(
        `/api/recurring/targets/${toggleActiveTarget.id}`,
        isCurrentlyActive
          ? { method: "DELETE" }
          : {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ is_active: true }),
            }
      );
      const json = await res.json();
      if (res.ok && json.success !== false) {
        toast({
          title: isCurrentlyActive
            ? "Target Dinonaktifkan / Dihapus"
            : "Target Diaktifkan",
          description:
            json.message ||
            `Target "${toggleActiveTarget.nama_lokasi}" berhasil diperbarui.`,
          variant: "success",
        });
        setToggleActiveTarget(null);
        fetchAllData(true);
      } else {
        toast({
          title: "Operasi Gagal",
          description: json.error || "Tidak dapat memperbarui status target.",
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
      setTogglingActive(false);
    }
  };

  // Bulk Execution
  const startBulkTransaction = async () => {
    setBulkStatus("running");
    setBulkResults({});
    setBulkProgress(0);
    setIsPaused(false);
    pausedRef.current = false;
    abortControllerRef.current = new AbortController();

    const queue = targets.filter(
      (t) => selectedIds.includes(t.id) && Boolean(t.is_active)
    );

    for (let i = 0; i < queue.length; i++) {
      if (abortControllerRef.current?.signal.aborted) break;

      if (pausedRef.current) {
        setBulkStatus("paused");
        while (pausedRef.current) {
          if (abortControllerRef.current?.signal.aborted) break;
          await new Promise((r) => setTimeout(r, 500));
        }
        if (abortControllerRef.current?.signal.aborted) break;
        setBulkStatus("running");
      }

      const item = queue[i];
      setBulkProgress(i);
      setCurrentProcessingId(item.id);
      setBulkResults((prev) => ({
        ...prev,
        [item.id]: { status: "pending", message: "Sedang diproses..." },
      }));

      try {
        const res = await fetch("/api/trx/recurring", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            target_id: item.id,
            sku: item.default_sku,
          }),
          signal: abortControllerRef.current.signal,
        });
        const json = await res.json();

        if (res.ok && json.success) {
          const data = json.data || {};
          const status = mapReceiptStatus(
            data.rc === "00"
              ? "SUCCESS"
              : data.rc === "03"
              ? "PENDING"
              : json.status || data.status || (data.rc ? "FAILED" : "PENDING")
          );
          setBulkResults((prev) => ({
            ...prev,
            [item.id]: {
              status,
              message:
                data.message ||
                json.message ||
                (status === "success"
                  ? "Berhasil"
                  : status === "pending"
                  ? "Diproses"
                  : "Gagal"),
            },
          }));
        } else {
          setBulkResults((prev) => ({
            ...prev,
            [item.id]: {
              status: "failed",
              message: json.error || "Gagal",
            },
          }));
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") break;
        setBulkResults((prev) => ({
          ...prev,
          [item.id]: { status: "failed", message: "Kesalahan koneksi" },
        }));
      }

      if (i < queue.length - 1 && !abortControllerRef.current?.signal.aborted) {
        let countdown = Math.max(0, bulkInterval);
        while (countdown > 0) {
          if (abortControllerRef.current?.signal.aborted) break;
          if (pausedRef.current) {
            setBulkStatus("paused");
            while (pausedRef.current) {
              if (abortControllerRef.current?.signal.aborted) break;
              await new Promise((r) => setTimeout(r, 500));
            }
            if (abortControllerRef.current?.signal.aborted) break;
            setBulkStatus("running");
          }

          setBulkResults((prev) => ({
            ...prev,
            [item.id]: {
              ...prev[item.id],
              message: `${prev[item.id]?.message || "Selesai"} (Jeda ${countdown}d)`,
            },
          }));

          await new Promise((r) => setTimeout(r, 1000));
          countdown--;
        }
      }
    }

    if (!abortControllerRef.current?.signal.aborted) {
      setBulkStatus("completed");
    }
    setCurrentProcessingId(null);
    fetchAllData(true);
  };

  const stopBulkTransaction = () => {
    abortControllerRef.current?.abort();
    pausedRef.current = false;
    setIsPaused(false);
    setBulkStatus("idle");
    setCurrentProcessingId(null);
  };

  // Helper filtered products for SKU pickers
  const filterProducts = (qText: string) => {
    const q = qText.trim().toLowerCase();
    if (!q) return sortedProducts;
    return sortedProducts.filter(
      (p) =>
        p.buyer_sku_code.toLowerCase().includes(q) ||
        p.product_name.toLowerCase().includes(q) ||
        (p.brand || "").toLowerCase().includes(q)
    );
  };

  const skuEditFilteredProducts = useMemo(
    () => filterProducts(skuEditSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sortedProducts, skuEditSearch]
  );

  const executeFilteredProducts = useMemo(
    () => filterProducts(executeSkuSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sortedProducts, executeSkuSearch]
  );

  const executeSelectedProduct = productMap.get(executeSku);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-14 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4 StatCards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Target Aktif"
          value={stats.totalActive}
          subtitle={`Tersebar di ${stats.activeGroupCount} grup aktif`}
          icon={CalendarClock}
        />
        <StatCard
          title="Terisi Bulan Ini"
          value={stats.paidCount}
          subtitle={
            stats.totalActive > 0
              ? `${Math.round((stats.paidCount / stats.totalActive) * 100)}% dari target aktif`
              : "Belum ada target aktif"
          }
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          title="Belum Terisi / Jatuh Tempo"
          value={stats.unfilledCount}
          subtitle={`${stats.overdueCount} jatuh tempo • ${stats.dueSoonCount} mendekati`}
          icon={AlertTriangle}
          tone={stats.overdueCount > 0 ? "danger" : "warning"}
        />
        <StatCard
          title="Pengeluaran Bulan Ini"
          value={`Rp ${monthlySpending.toLocaleString("id-ID")}`}
          subtitle="Total transaksi sukses bulan berjalan"
          icon={Wallet}
          tone="primary"
        />
      </div>

      {/* Main Card with Filter Bar, Bulk Bar & Table */}
      <Card className="overflow-hidden">
        {/* Filter & Action Toolbar */}
        <div className="border-b border-slate-200 bg-white p-4 sm:px-6 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  placeholder="Cari lokasi, nomor, SKU..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>

              <select
                aria-label="Filter grup layanan berkala"
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">Semua Grup</option>
                {groups.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name}
                    {!g.is_active ? " (Nonaktif)" : ""}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status bulan ini"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">Semua Status Bulan Ini</option>
                <option value="UNFILLED">Belum Diisi</option>
                <option value="DUE">Jatuh Tempo / Mendekati</option>
                <option value="SUCCESS">Sukses</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Gagal</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fetchAllData(true)}
                disabled={refreshing}
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
                  aria-hidden="true"
                />
                Refresh
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setGroupDialogOpen(true)}
              >
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Kelola Grup
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditingTarget(null);
                  setTargetDialogOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Target
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <Checkbox
                checked={showInactive}
                onCheckedChange={(checked) => setShowInactive(Boolean(checked))}
              />
              <span>Tampilkan Nonaktif</span>
            </label>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleSelectUnfilledThisMonth}
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Pilih Belum Diisi Bulan Ini
            </Button>
          </div>
        </div>

        {/* Bulk Selection Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 sm:px-6 py-3 text-white">
            <div className="flex items-center gap-3">
              <Badge className="bg-blue-600 text-white border-transparent tabular-nums">
                {selectedIds.length} terpilih
              </Badge>
              <span className="text-sm font-medium text-slate-200">
                Siap dijalankan berurutan sesuai SKU masing-masing baris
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

              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setBulkStatus("idle");
                  setBulkResults({});
                  setBulkProgress(0);
                  setIsBulkOpen(true);
                }}
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Mulai Transaksi Massal
              </Button>
            </div>
          </div>
        )}

        {/* Table */}
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12 pl-6">
                    <Checkbox
                      aria-label="Pilih semua target aktif pada hasil filter"
                      checked={
                        filteredActiveTargets.length > 0 &&
                        filteredActiveTargets.every((t) =>
                          selectedIds.includes(t.id)
                        )
                      }
                      onCheckedChange={(checked) =>
                        handleSelectAllFiltered(Boolean(checked))
                      }
                    />
                  </TableHead>
                  <TableHead>Lokasi Mesin &amp; Grup</TableHead>
                  <TableHead>Nomor Tujuan</TableHead>
                  <TableHead>SKU Produk</TableHead>
                  <TableHead>Jadwal Siklus</TableHead>
                  <TableHead className="text-center">Status Bulan Ini</TableHead>
                  <TableHead className="text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredTargets.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={7} className="p-0">
                      <EmptyState
                        icon={CalendarClock}
                        title="Belum Ada Target Layanan Berkala"
                        description={
                          search || selectedGroupId !== "ALL" || statusFilter !== "ALL"
                            ? "Tidak ada target yang cocok dengan filter saat ini."
                            : "Tambahkan target layanan berkala seperti paket internet Telkomsel 5GB."
                        }
                        action={
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setEditingTarget(null);
                              setTargetDialogOpen(true);
                            }}
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Tambah Target
                          </Button>
                        }
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  pagination.paginatedItems.map((target) => {
                    const isActive = Boolean(target.is_active);
                    const prod = productMap.get(target.default_sku);
                    const roundedPrice =
                      target.rounded_price ??
                      roundUpToThousand(
                        Number(target.catalog_price ?? prod?.price ?? 0)
                      );
                    const dueInfo =
                      DUE_STATE_BADGE[target.due_state] ||
                      DUE_STATE_BADGE.NO_SCHEDULE;
                    const isRecSku = RECOMMENDED_SKUS.has(target.default_sku);
                    const hasHistory = Boolean(
                      target.monthly_status || target.last_trx_at
                    );

                    return (
                      <TableRow
                        key={target.id}
                        data-state={
                          selectedIds.includes(target.id)
                            ? "selected"
                            : undefined
                        }
                        className={cn(!isActive && "opacity-60 bg-slate-50/50")}
                      >
                        <TableCell className="pl-6">
                          <Checkbox
                            aria-label={`Pilih ${target.nama_lokasi}`}
                            disabled={!isActive}
                            checked={selectedIds.includes(target.id)}
                            onCheckedChange={() =>
                              handleToggleSelect(target.id)
                            }
                          />
                        </TableCell>

                        {/* 2. Lokasi Mesin & Grup */}
                        <TableCell className="whitespace-normal min-w-[210px] max-w-[280px]">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900">
                                {target.nama_lokasi}
                              </span>
                              {!isActive && (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] px-1.5 py-0"
                                >
                                  Nonaktif
                                </Badge>
                              )}
                            </div>

                            {target.group_name && (
                              <div>
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-medium text-slate-600 bg-slate-50"
                                >
                                  {target.group_name}
                                </Badge>
                              </div>
                            )}

                            {(target.pic_name ||
                              target.pic_wa ||
                              target.keterangan) && (
                              <p className="text-[11px] text-slate-500 line-clamp-2">
                                {[
                                  target.pic_name
                                    ? `PIC: ${target.pic_name}`
                                    : null,
                                  target.pic_wa ? target.pic_wa : null,
                                  target.keterangan,
                                ]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </p>
                            )}
                          </div>
                        </TableCell>

                        {/* 3. Nomor Tujuan */}
                        <TableCell>
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
                            {target.customer_no}
                          </span>
                        </TableCell>

                        {/* 4. SKU Produk (per-row inline changer) */}
                        <TableCell className="whitespace-normal min-w-[200px]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "font-mono text-[11px]",
                                    isRecSku
                                      ? "border-blue-200 bg-blue-50 text-blue-700"
                                      : "border-slate-200 bg-white text-slate-700"
                                  )}
                                >
                                  {isRecSku && (
                                    <Star
                                      className="h-2.5 w-2.5 fill-amber-500 text-amber-500"
                                      aria-hidden="true"
                                    />
                                  )}
                                  {target.default_sku}
                                </Badge>
                                <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                                  Rp {roundedPrice.toLocaleString("id-ID")}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 line-clamp-1">
                                {target.product_name ||
                                  prod?.product_name ||
                                  target.default_sku}
                              </p>
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              title="Ubah SKU untuk baris ini"
                              aria-label={`Ubah SKU untuk ${target.nama_lokasi}`}
                              onClick={() => handleOpenSkuEdit(target)}
                              className="shrink-0 text-slate-400 hover:text-blue-600"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>

                        {/* 5. Jadwal Siklus */}
                        <TableCell>
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-slate-800">
                              {target.effective_billing_day
                                ? `Tgl ${target.effective_billing_day}`
                                : "Fleksibel"}
                            </p>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                dueInfo.classes
                              )}
                            >
                              {dueInfo.label}
                            </span>
                          </div>
                        </TableCell>

                        {/* 6. Status Bulan Ini */}
                        <TableCell className="text-center">
                          <StatusBadge
                            status={target.monthly_status || "UNINITIALIZED"}
                          />
                        </TableCell>

                        {/* 7. Aksi */}
                        <TableCell className="text-right pr-6">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {isActive && (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleOpenExecute(target)}
                              >
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                Isi Sekarang
                              </Button>
                            )}

                            {hasHistory && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={checkingTargetId === target.id}
                                onClick={() =>
                                  handleCheckStatusOrReceipt(target)
                                }
                              >
                                {checkingTargetId === target.id ? (
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Eye
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                                Status / Struk
                              </Button>
                            )}

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditingTarget(target);
                                setTargetDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </Button>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn(
                                isActive
                                  ? "text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                                  : "text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                              )}
                              onClick={() => setToggleActiveTarget(target)}
                            >
                              {isActive ? (
                                <>
                                  <PowerOff
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Nonaktifkan
                                </>
                              ) : (
                                <>
                                  <Power
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Aktifkan
                                </>
                              )}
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
            itemLabel="target"
          />
        </CardContent>
      </Card>

      {/* Per-row SKU Changer Dialog */}
      <Dialog
        open={Boolean(skuEditTarget)}
        onOpenChange={(open) => !open && setSkuEditTarget(null)}
      >
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[85vh] flex flex-col">
          <DialogHeader className="border-b border-slate-100 px-6 py-4">
            <DialogTitle>Ubah SKU Baris Ini</DialogTitle>
            <DialogDescription>
              {skuEditTarget
                ? `Pilih SKU default baru khusus untuk "${skuEditTarget.nama_lokasi}" (${skuEditTarget.customer_no}). Target lain tidak berubah.`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 space-y-3 flex-1 overflow-hidden flex flex-col">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Cari SKU atau nama produk (telkom5gb, TD305)..."
                value={skuEditSearch}
                onChange={(e) => setSkuEditSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 p-2 max-h-80">
              {skuEditFilteredProducts.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Produk tidak ditemukan.
                </p>
              ) : (
                skuEditFilteredProducts.slice(0, 60).map((p) => {
                  const isCurrent =
                    skuEditTarget?.default_sku === p.buyer_sku_code;
                  const isRec = RECOMMENDED_SKUS.has(p.buyer_sku_code);
                  const rounded =
                    p.rounded_price ?? roundUpToThousand(Number(p.price || 0));

                  return (
                    <button
                      key={p.buyer_sku_code}
                      type="button"
                      disabled={savingRowSku}
                      onClick={() => handleSaveRowSku(p.buyer_sku_code)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                        isCurrent
                          ? "bg-blue-50 border border-blue-200"
                          : isRec
                          ? "bg-amber-50/40 hover:bg-amber-50 border border-transparent"
                          : "hover:bg-slate-50 border border-transparent"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {p.buyer_sku_code}
                          </span>
                          {isRec && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <Star
                                className="h-2.5 w-2.5 fill-amber-500 text-amber-500"
                                aria-hidden="true"
                              />
                              Rekomendasi
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-600 mt-0.5">
                          {p.product_name}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="text-xs font-semibold text-slate-900">
                            Rp {rounded.toLocaleString("id-ID")}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Modal Rp {Number(p.price || 0).toLocaleString("id-ID")}
                          </p>
                        </div>
                        {isCurrent && (
                          <Check
                            className="h-4 w-4 text-blue-600"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-3.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSkuEditTarget(null)}
              disabled={savingRowSku}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Execute ("Isi Sekarang") Dialog */}
      <Dialog
        open={Boolean(executeTarget)}
        onOpenChange={(open) =>
          !executingSingle && !open && setExecuteTarget(null)
        }
      >
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="border-b border-slate-100 px-6 py-4">
            <DialogTitle>Konfirmasi Pengisian Layanan Berkala</DialogTitle>
            <DialogDescription>
              Anda dapat mengganti SKU hanya untuk eksekusi kali ini tanpa mengubah SKU default target.
            </DialogDescription>
          </DialogHeader>

          {executeTarget && (
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Lokasi Mesin</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {executeTarget.nama_lokasi}
                  </span>
                </div>
                {executeTarget.group_name && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Grup</span>
                    <span className="font-medium text-slate-800">
                      {executeTarget.group_name}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Nomor Tujuan</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {executeTarget.customer_no}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Paket Terpilih</span>
                  <span className="font-semibold text-blue-700 text-right">
                    <span className="font-mono">{executeSku}</span>
                    {executeSelectedProduct && (
                      <span className="block text-xs font-normal text-slate-600">
                        {executeSelectedProduct.product_name} — Rp{" "}
                        {roundUpToThousand(
                          Number(executeSelectedProduct.price || 0)
                        ).toLocaleString("id-ID")}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Override SKU Sementara (Opsional)
                </Label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    placeholder="Cari SKU lain untuk eksekusi ini..."
                    value={executeSkuSearch}
                    onChange={(e) => setExecuteSkuSearch(e.target.value)}
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1 rounded-lg border border-slate-200 p-1.5">
                  {executeFilteredProducts.slice(0, 50).map((p) => {
                    const isSelected = executeSku === p.buyer_sku_code;
                    const isRec = RECOMMENDED_SKUS.has(p.buyer_sku_code);
                    const rounded =
                      p.rounded_price ??
                      roundUpToThousand(Number(p.price || 0));

                    return (
                      <button
                        key={p.buyer_sku_code}
                        type="button"
                        onClick={() => setExecuteSku(p.buyer_sku_code)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors",
                          isSelected
                            ? "bg-blue-50 border border-blue-200"
                            : "hover:bg-slate-50 border border-transparent"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-slate-900">
                              {p.buyer_sku_code}
                            </span>
                            {isRec && (
                              <Star
                                className="h-3 w-3 fill-amber-500 text-amber-500"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="truncate text-slate-600">
                            {p.product_name}
                          </p>
                        </div>
                        <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                          Rp {rounded.toLocaleString("id-ID")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExecuteTarget(null)}
              disabled={executingSingle}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleConfirmExecuteSingle}
              disabled={executingSingle || !executeSku}
            >
              {executingSingle && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              Eksekusi Sekarang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Execution Dialog */}
      <Dialog
        open={isBulkOpen}
        onOpenChange={(open) => {
          if (!open && bulkStatus === "running") return;
          setIsBulkOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-xl p-0 overflow-hidden">
          <DialogHeader className="border-b border-slate-100 px-6 py-4">
            <DialogTitle className="flex items-center gap-2">
              <ListRestart className="h-5 w-5 text-blue-600" aria-hidden="true" />
              Transaksi Massal Layanan Berkala
            </DialogTitle>
            <DialogDescription>
              Atur jeda antar pengiriman dan pantau progres eksekusi antrian.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="recurring_bulk_interval">
                  Interval Jeda (Detik)
                </Label>
                <Input
                  id="recurring_bulk_interval"
                  type="number"
                  min={0}
                  disabled={bulkStatus === "running" || bulkStatus === "paused"}
                  value={bulkInterval}
                  onChange={(e) =>
                    setBulkInterval(Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Total Antrian</Label>
                <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {selectedIds.length} Target
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Status Antrian
                </span>
                {(bulkStatus === "running" || bulkStatus === "paused") && (
                  <span className="text-xs font-medium text-blue-600 tabular-nums">
                    Memproses {bulkProgress + 1} dari {selectedIds.length}
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {targets
                  .filter(
                    (t) => selectedIds.includes(t.id) && Boolean(t.is_active)
                  )
                  .map((target, idx) => {
                    const result = bulkResults[target.id];
                    const isCurrent = currentProcessingId === target.id;

                    return (
                      <div
                        key={target.id}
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
                              {target.nama_lokasi}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono">
                                {target.customer_no}
                              </span>
                              <span>•</span>
                              <span className="font-mono font-semibold text-slate-700">
                                {target.default_sku}
                              </span>
                            </div>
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
              <div className="flex w-full justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsBulkOpen(false)}
                >
                  Tutup
                </Button>
                <Button type="button" onClick={startBulkTransaction}>
                  {bulkStatus === "completed"
                    ? "Jalankan Ulang"
                    : "Eksekusi Antrian"}
                </Button>
              </div>
            ) : (
              <div className="flex w-full gap-2">
                <Button
                  type="button"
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
                  type="button"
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

      {/* Group Manager Dialog */}
      <GroupManagerDialog
        open={groupDialogOpen}
        onOpenChange={setGroupDialogOpen}
        groups={groups}
        products={products}
        onSuccess={() => fetchAllData(true)}
      />

      {/* Target Create / Edit Dialog */}
      <TargetFormDialog
        open={targetDialogOpen}
        onOpenChange={setTargetDialogOpen}
        target={editingTarget}
        groups={groups}
        products={products}
        onSuccess={() => fetchAllData(true)}
      />

      {/* Deactivate / Activate Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(toggleActiveTarget)}
        onOpenChange={(open) => !open && setToggleActiveTarget(null)}
        title={
          toggleActiveTarget && Boolean(toggleActiveTarget.is_active)
            ? "Nonaktifkan / Hapus Target?"
            : "Aktifkan Kembali Target?"
        }
        description={
          toggleActiveTarget
            ? Boolean(toggleActiveTarget.is_active)
              ? `Target "${toggleActiveTarget.nama_lokasi}" (${toggleActiveTarget.customer_no}) akan dihapus jika belum memiliki transaksi, atau dinonaktifkan jika sudah memiliki riwayat transaksi.`
              : `Target "${toggleActiveTarget.nama_lokasi}" akan diaktifkan kembali untuk transaksi berkala.`
            : ""
        }
        confirmLabel={
          toggleActiveTarget && Boolean(toggleActiveTarget.is_active)
            ? "Ya, Nonaktifkan"
            : "Ya, Aktifkan"
        }
        variant={
          toggleActiveTarget && Boolean(toggleActiveTarget.is_active)
            ? "destructive"
            : "default"
        }
        loading={togglingActive}
        onConfirm={handleConfirmToggleActive}
      />

      {/* Receipt Modal */}
      <ReceiptModal
        open={receiptModal.open}
        onOpenChange={(open) =>
          setReceiptModal((prev) => ({ ...prev, open }))
        }
        type="RECURRING"
        status={receiptModal.status}
        title={receiptModal.title}
        message={receiptModal.message}
        sn={receiptModal.sn}
        ref_id={receiptModal.ref_id}
        price={receiptModal.price}
        raw_response={receiptModal.raw_response}
        station_name={receiptModal.station_name}
        customer_no={receiptModal.customer_no}
        created_at={receiptModal.created_at}
        group_name={receiptModal.group_name}
        product_name={receiptModal.product_name}
        sku={receiptModal.sku}
      />
    </div>
  );
}
