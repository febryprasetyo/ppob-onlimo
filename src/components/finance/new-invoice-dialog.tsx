"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  Calculator,
  ChevronRight,
  Wifi,
  Zap,
  CreditCard,
  Repeat,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface OrbitAsset {
  id: number;
  nama_stasiun: string;
  phone_number: string;
}

interface PlnAsset {
  id: number;
  nama_stasiun: string;
  meter_number: string;
}

interface RecurringTargetItem {
  id: number;
  group_id: number;
  group_name: string;
  nama_lokasi: string;
  customer_no: string;
  default_sku: string;
  product_name: string;
  category: string | null;
  price: number;
  rounded_price: number;
  invoice_description: string;
}

interface RecurringBreakdownItem {
  id: number;
  nama_lokasi: string;
  group_name: string;
  sku: string;
  description: string;
  price: number;
  rounded_price: number;
}

export interface GeneratedInvoice {
  id: string;
  invoice_no: string;
  period: string;
  total_amount: number | string;
  status: string;
}

export function NewInvoiceDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (invoice: GeneratedInvoice) => void;
}) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [orbitAssets, setOrbitAssets] = useState<OrbitAsset[]>([]);
  const [selectedOrbits, setSelectedOrbits] = useState<number[]>([]);
  const [plnAssets, setPlnAssets] = useState<PlnAsset[]>([]);
  const [selectedPlns, setSelectedPlns] = useState<number[]>([]);
  const [recurringTargets, setRecurringTargets] = useState<RecurringTargetItem[]>([]);
  const [selectedRecurrings, setSelectedRecurrings] = useState<number[]>([]);
  const [recurringGroupFilter, setRecurringGroupFilter] = useState<string>("ALL");
  const [uniqueCode, setUniqueCode] = useState("");
  const [summary, setSummary] = useState<{
    plnTotal: number;
    orbitTotal: number;
    recurringTotal: number;
    adminFee: number;
    recurringBreakdown: RecurringBreakdownItem[];
  } | null>(null);
  const [period, setPeriod] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  });

  useEffect(() => {
    if (open) {
      setStep(1);
      setUniqueCode("");
      setSummary(null);
      setSelectedOrbits([]);
      setSelectedPlns([]);
      setSelectedRecurrings([]);
      setRecurringGroupFilter("ALL");
      setLoadingAssets(true);

      Promise.all([
        fetch("/api/finance/orbit-assets")
          .then((res) => res.json())
          .then((data) => setOrbitAssets(Array.isArray(data) ? data : []))
          .catch(() => setOrbitAssets([])),
        fetch("/api/finance/pln-assets")
          .then((res) => res.json())
          .then((data) => setPlnAssets(Array.isArray(data) ? data : []))
          .catch(() => setPlnAssets([])),
        fetch("/api/finance/recurring-targets")
          .then((res) => res.json())
          .then((json) =>
            setRecurringTargets(
              json?.success && Array.isArray(json.data) ? json.data : []
            )
          )
          .catch(() => setRecurringTargets([])),
      ]).finally(() => setLoadingAssets(false));
    }
  }, [open]);

  const recurringGroups = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of recurringTargets) {
      if (!map.has(item.group_id)) {
        map.set(item.group_id, item.group_name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [recurringTargets]);

  const filteredRecurringTargets = useMemo(() => {
    if (recurringGroupFilter === "ALL") return recurringTargets;
    const gid = Number(recurringGroupFilter);
    return recurringTargets.filter((t) => t.group_id === gid);
  }, [recurringTargets, recurringGroupFilter]);

  const allFilteredRecurringSelected = useMemo(() => {
    if (filteredRecurringTargets.length === 0) return false;
    return filteredRecurringTargets.every((t) =>
      selectedRecurrings.includes(t.id)
    );
  }, [filteredRecurringTargets, selectedRecurrings]);

  const totalSelectedCount =
    selectedPlns.length + selectedOrbits.length + selectedRecurrings.length;

  const handleNext = async () => {
    if (totalSelectedCount === 0) return;
    setLoading(true);
    try {
      const res = await fetch("/api/finance/calculate-total", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selected_orbit_ids: selectedOrbits,
          selected_pln_ids: selectedPlns,
          selected_recurring_ids: selectedRecurrings,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSummary(json.data);
        setStep(2);
      } else {
        toast({
          title: "Gagal Menghitung Total",
          description: json.error || "Periksa pilihan aset Anda.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Gagal menghitung estimasi total.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/finance/generate-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_month: period.month,
          period_year: period.year,
          selected_orbit_ids: selectedOrbits,
          selected_pln_ids: selectedPlns,
          selected_recurring_ids: selectedRecurrings,
          unique_code: parseInt(uniqueCode || "0", 10),
        }),
      });
      const data = await res.json();
      if (data.success) {
        onSuccess(data.invoice);
        onOpenChange(false);
      } else {
        toast({
          title: "Gagal Membuat Invoice",
          description: data.error || "Terjadi kesalahan saat menyimpan invoice.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Gagal membuat pengajuan deposit.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleOrbit = (id: number) => {
    setSelectedOrbits((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleAllOrbits = () => {
    if (selectedOrbits.length === orbitAssets.length) {
      setSelectedOrbits([]);
    } else {
      setSelectedOrbits(orbitAssets.map((a) => a.id));
    }
  };

  const togglePln = (id: number) => {
    setSelectedPlns((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleAllPlns = () => {
    if (selectedPlns.length === plnAssets.length) {
      setSelectedPlns([]);
    } else {
      setSelectedPlns(plnAssets.map((a) => a.id));
    }
  };

  const toggleRecurring = (id: number) => {
    setSelectedRecurrings((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleAllFilteredRecurrings = () => {
    const filteredIds = filteredRecurringTargets.map((t) => t.id);
    if (allFilteredRecurringSelected) {
      setSelectedRecurrings((prev) =>
        prev.filter((id) => !filteredIds.includes(id))
      );
    } else {
      setSelectedRecurrings((prev) =>
        Array.from(new Set([...prev, ...filteredIds]))
      );
    }
  };

  const totalAmount =
    (summary?.plnTotal || 0) +
    (summary?.orbitTotal || 0) +
    (summary?.recurringTotal || 0) +
    (summary?.adminFee || 0) +
    parseInt(uniqueCode || "0", 10);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="border-b border-slate-100 px-6 py-4">
          <DialogTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-blue-600" aria-hidden="true" />
            Buat Pengajuan Deposit
          </DialogTitle>
          <DialogDescription>
            Langkah {step} dari 2 —{" "}
            {step === 1
              ? "Pilih periode, stasiun ONLIMO, dan layanan berkala yang diajukan."
              : "Periksa rincian anggaran dan kode unik transaksi."}
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 space-y-5 overflow-y-auto bg-white">
          {step === 1 ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="inv-month">Bulan Periode</Label>
                  <select
                    id="inv-month"
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    value={period.month}
                    onChange={(e) =>
                      setPeriod({
                        ...period,
                        month: parseInt(e.target.value, 10),
                      })
                    }
                  >
                    {[...Array(12)].map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {new Date(2024, i).toLocaleString("id-ID", {
                          month: "long",
                        })}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inv-year">Tahun Anggaran</Label>
                  <Input
                    id="inv-year"
                    type="number"
                    className="tabular-nums"
                    value={period.year}
                    onChange={(e) =>
                      setPeriod({
                        ...period,
                        year: parseInt(e.target.value, 10),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* PLN Selection */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Aset PLN
                      </span>
                      <Badge variant="secondary" className="tabular-nums">
                        {selectedPlns.length}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={toggleAllPlns}
                    >
                      {selectedPlns.length === plnAssets.length &&
                      plnAssets.length > 0
                        ? "Lepas Semua"
                        : "Pilih Semua"}
                    </Button>
                  </div>
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                      {loadingAssets && plnAssets.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          Memuat daftar aset PLN...
                        </div>
                      ) : plnAssets.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          Belum ada aset PLN.
                        </div>
                      ) : (
                        plnAssets.map((asset) => {
                          const checked = selectedPlns.includes(asset.id);
                          return (
                            <button
                              key={asset.id}
                              type="button"
                              onClick={() => togglePln(asset.id)}
                              className={cn(
                                "flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50",
                                checked && "bg-blue-50/50"
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => togglePln(asset.id)}
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  {asset.nama_stasiun}
                                </p>
                                <p className="font-mono text-xs text-slate-500">
                                  {asset.meter_number}
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* Orbit Selection */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Modem Orbit
                      </span>
                      <Badge variant="secondary" className="tabular-nums">
                        {selectedOrbits.length}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={toggleAllOrbits}
                    >
                      {selectedOrbits.length === orbitAssets.length &&
                      orbitAssets.length > 0
                        ? "Lepas Semua"
                        : "Pilih Semua"}
                    </Button>
                  </div>
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                      {loadingAssets && orbitAssets.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          Memuat daftar aset Orbit...
                        </div>
                      ) : orbitAssets.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          Belum ada aset Orbit.
                        </div>
                      ) : (
                        orbitAssets.map((asset) => {
                          const checked = selectedOrbits.includes(asset.id);
                          return (
                            <button
                              key={asset.id}
                              type="button"
                              onClick={() => toggleOrbit(asset.id)}
                              className={cn(
                                "flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50",
                                checked && "bg-blue-50/50"
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggleOrbit(asset.id)}
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  {asset.nama_stasiun}
                                </p>
                                <p className="font-mono text-xs text-slate-500">
                                  {asset.phone_number}
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Recurring Services (Non-Onlimo) Selection */}
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Layanan Berkala (Non-Onlimo)
                    </span>
                    <Badge variant="secondary" className="tabular-nums">
                      {selectedRecurrings.length}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Filter grup layanan berkala"
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      value={recurringGroupFilter}
                      onChange={(e) => setRecurringGroupFilter(e.target.value)}
                    >
                      <option value="ALL">Semua Grup</option>
                      {recurringGroups.map((group) => (
                        <option key={group.id} value={String(group.id)}>
                          {group.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={toggleAllFilteredRecurrings}
                      disabled={filteredRecurringTargets.length === 0}
                    >
                      {allFilteredRecurringSelected
                        ? "Lepas Semua"
                        : "Pilih Semua"}
                    </Button>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {loadingAssets && recurringTargets.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Memuat daftar layanan berkala...
                      </div>
                    ) : filteredRecurringTargets.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Belum ada target layanan berkala aktif.
                      </div>
                    ) : (
                      filteredRecurringTargets.map((target) => {
                        const checked = selectedRecurrings.includes(target.id);
                        return (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => toggleRecurring(target.id)}
                            className={cn(
                              "flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50",
                              checked && "bg-emerald-50/50"
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleRecurring(target.id)}
                              onClick={(e) => e.stopPropagation()}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  {target.nama_lokasi}
                                </p>
                                <span className="hidden sm:inline-block truncate rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  {target.group_name}
                                </span>
                              </div>
                              <p className="font-mono text-xs text-slate-500">
                                {target.customer_no} &bull; {target.default_sku}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-semibold text-slate-700 tabular-nums">
                              Rp {target.rounded_price.toLocaleString("id-ID")}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <Zap className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        Total Tagihan PLN
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedPlns.length} Aset
                      </p>
                    </div>
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    Rp {(summary?.plnTotal || 0).toLocaleString("id-ID")}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <Wifi className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        Total Paket Data Orbit
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedOrbits.length} Aset
                      </p>
                    </div>
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    Rp {(summary?.orbitTotal || 0).toLocaleString("id-ID")}
                  </span>
                </div>

                {/* Recurring Breakdown */}
                <div className="py-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Repeat
                        className="h-4 w-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          Layanan Berkala (Non-Onlimo)
                        </p>
                        <p className="text-xs text-slate-500">
                          {summary?.recurringBreakdown?.length || 0} Layanan
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      Rp {(summary?.recurringTotal || 0).toLocaleString("id-ID")}
                    </span>
                  </div>

                  {summary?.recurringBreakdown &&
                    summary.recurringBreakdown.length > 0 && (
                      <div className="ml-6.5 rounded-lg border border-slate-100 bg-slate-50/80 divide-y divide-slate-100 max-h-40 overflow-y-auto">
                        {summary.recurringBreakdown.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">
                                {item.description}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {item.group_name} &bull;{" "}
                                <span className="font-mono">{item.sku}</span>
                              </p>
                            </div>
                            <span className="shrink-0 font-semibold text-slate-700 tabular-nums">
                              Rp {item.rounded_price.toLocaleString("id-ID")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <CreditCard
                      className="h-4 w-4 text-emerald-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        Biaya Admin Bank
                      </p>
                      <p className="text-xs text-slate-500">VA Fee</p>
                    </div>
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    Rp {(summary?.adminFee || 0).toLocaleString("id-ID")}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="unique_code">
                    Kode Unik Transaksi <span className="text-rose-600">*</span>
                  </Label>
                  <span className="text-xs font-medium text-blue-700">
                    Wajib diisi
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">
                    Rp
                  </span>
                  <Input
                    id="unique_code"
                    type="text"
                    inputMode="numeric"
                    placeholder="000"
                    className="pl-10 font-mono font-semibold tabular-nums"
                    value={uniqueCode}
                    onChange={(e) =>
                      setUniqueCode(e.target.value.replace(/\D/g, ""))
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-900 px-5 py-4 text-white">
                <div>
                  <p className="text-xs text-slate-400">
                    Grand Total Pengajuan
                  </p>
                  <p className="text-xl font-bold text-emerald-400 tabular-nums">
                    Rp {totalAmount.toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-300 font-mono">
                  Periode {period.month}/{period.year}
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => (step === 1 ? onOpenChange(false) : setStep(1))}
          >
            {step === 1 ? "Batal" : "Kembali"}
          </Button>
          {step === 1 ? (
            <Button
              onClick={handleNext}
              disabled={loading || totalSelectedCount === 0}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
              Lanjut ke Ringkasan
            </Button>
          ) : (
            <Button
              onClick={handleGenerate}
              disabled={loading || !uniqueCode}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Calculator className="h-4 w-4" aria-hidden="true" />
              )}
              Konfirmasi &amp; Buat Invoice
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
