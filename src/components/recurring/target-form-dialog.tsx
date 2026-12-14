"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast";
import {
  roundUpToThousand,
  type DueState,
  type MonthlyTrxStatus,
} from "@/lib/recurring-helper";
import {
  Loader2,
  Search,
  Star,
  Check,
  Package,
  CalendarClock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { RecurringGroup, RecurringProduct } from "./group-manager-dialog";

export interface RecurringTarget {
  id: number;
  group_id: number;
  group_name?: string;
  group_code?: string | null;
  nama_lokasi: string;
  customer_no: string;
  default_sku: string;
  billing_day?: number | null;
  effective_billing_day?: number | null;
  pic_name?: string | null;
  pic_wa?: string | null;
  keterangan?: string | null;
  is_active: boolean | number;
  last_trx_status?: string | null;
  last_trx_at?: string | null;
  monthly_status: MonthlyTrxStatus;
  due_state: DueState;
  catalog_price?: number | null;
  rounded_price?: number | null;
  product_name?: string | null;
  product_category?: string | null;
  product_active?: boolean | number | null;
}

interface TargetFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: RecurringTarget | null;
  groups: RecurringGroup[];
  products: RecurringProduct[];
  onSuccess: () => void;
}

const RECOMMENDED_SKUS = new Set(["telkom5gb", "TD305"]);

export function TargetFormDialog({
  open,
  onOpenChange,
  target,
  groups,
  products,
  onSuccess,
}: TargetFormDialogProps) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [skuSearch, setSkuSearch] = useState("");

  const activeGroups = useMemo(
    () => groups.filter((g) => Boolean(g.is_active)),
    [groups]
  );

  const [form, setForm] = useState({
    group_id: "",
    nama_lokasi: "",
    customer_no: "",
    default_sku: "telkom5gb",
    billing_day: "",
    pic_name: "",
    pic_wa: "",
    keterangan: "",
    is_active: true,
  });

  useEffect(() => {
    if (!open) return;
    setSkuSearch("");
    if (target) {
      setForm({
        group_id: String(target.group_id),
        nama_lokasi: target.nama_lokasi || "",
        customer_no: target.customer_no || "",
        default_sku: target.default_sku || "telkom5gb",
        billing_day:
          target.billing_day !== null && target.billing_day !== undefined
            ? String(target.billing_day)
            : "",
        pic_name: target.pic_name || "",
        pic_wa: target.pic_wa || "",
        keterangan: target.keterangan || "",
        is_active: Boolean(target.is_active),
      });
    } else {
      const defaultGroup = activeGroups[0] || groups[0];
      setForm({
        group_id: defaultGroup ? String(defaultGroup.id) : "",
        nama_lokasi: "",
        customer_no: "",
        default_sku: defaultGroup?.default_sku || "telkom5gb",
        billing_day: "",
        pic_name: "",
        pic_wa: "",
        keterangan: "",
        is_active: true,
      });
    }
  }, [open, target, activeGroups, groups]);

  const filteredProducts = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!q) return true;
      return (
        p.buyer_sku_code.toLowerCase().includes(q) ||
        p.product_name.toLowerCase().includes(q) ||
        (p.brand || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const aRec = RECOMMENDED_SKUS.has(a.buyer_sku_code) ? 0 : 1;
      const bRec = RECOMMENDED_SKUS.has(b.buyer_sku_code) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return Number(a.price || 0) - Number(b.price || 0);
    });
  }, [products, skuSearch]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.buyer_sku_code === form.default_sku),
    [products, form.default_sku]
  );

  const selectableGroups = useMemo(() => {
    if (!target) return activeGroups.length > 0 ? activeGroups : groups;
    return groups.filter(
      (g) => Boolean(g.is_active) || g.id === target.group_id
    );
  }, [target, activeGroups, groups]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const groupIdNum = Number(form.group_id);
    if (!Number.isInteger(groupIdNum) || groupIdNum <= 0) {
      toast({
        title: "Grup Belum Dipilih",
        description: "Pilih grup atau proyek untuk target ini.",
        variant: "error",
      });
      return;
    }

    const namaLokasi = form.nama_lokasi.trim();
    if (!namaLokasi) {
      toast({
        title: "Nama Lokasi Wajib Diisi",
        description: "Masukkan nama lokasi mesin atau target pengisian.",
        variant: "error",
      });
      return;
    }

    const cleanedCustomerNo = form.customer_no.replace(/\D/g, "");
    if (!/^\d{8,20}$/.test(cleanedCustomerNo)) {
      toast({
        title: "Nomor Tujuan Tidak Valid",
        description: "Nomor tujuan harus berisi 8 hingga 20 digit angka.",
        variant: "error",
      });
      return;
    }

    if (!form.default_sku.trim()) {
      toast({
        title: "SKU Produk Wajib Dipilih",
        description: "Pilih paket / SKU Digiflazz untuk target ini.",
        variant: "error",
      });
      return;
    }

    let billingDay: number | null = null;
    if (form.billing_day.trim() !== "") {
      const parsed = Number(form.billing_day.trim());
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        toast({
          title: "Tanggal Jatuh Tempo Tidak Valid",
          description: "Tanggal siklus harus berupa angka bulat antara 1 dan 31.",
          variant: "error",
        });
        return;
      }
      billingDay = parsed;
    }

    setSaving(true);
    try {
      const payload = {
        group_id: groupIdNum,
        nama_lokasi: namaLokasi,
        customer_no: cleanedCustomerNo,
        default_sku: form.default_sku.trim(),
        billing_day: billingDay,
        pic_name: form.pic_name.trim() || null,
        pic_wa: form.pic_wa.trim() || null,
        keterangan: form.keterangan.trim() || null,
        is_active: form.is_active,
      };

      const url = target
        ? `/api/recurring/targets/${target.id}`
        : "/api/recurring/targets";
      const method = target ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (res.ok && json.success !== false) {
        toast({
          title: target ? "Target Diperbarui" : "Target Ditambahkan",
          description: `Target "${namaLokasi}" (${cleanedCustomerNo}) berhasil disimpan.`,
          variant: "success",
        });
        onOpenChange(false);
        onSuccess();
      } else {
        toast({
          title: "Gagal Menyimpan Target",
          description: json.error || "Terjadi kesalahan saat menyimpan data.",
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
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 overflow-hidden max-h-[92vh] flex flex-col">
        <DialogHeader className="border-b border-slate-100 px-6 py-4">
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-blue-600" aria-hidden="true" />
            {target ? "Edit Target Layanan Berkala" : "Tambah Target Layanan Berkala"}
          </DialogTitle>
          <DialogDescription>
            Daftarkan nomor tujuan non-ONLIMO untuk pengisian rutin bulanan atau berkala.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="target_group_id">
                Grup / Proyek <span className="text-rose-600">*</span>
              </Label>
              <select
                id="target_group_id"
                value={form.group_id}
                onChange={(e) =>
                  setForm({ ...form, group_id: e.target.value })
                }
                required
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="" disabled>
                  Pilih grup...
                </option>
                {selectableGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                    {!g.is_active ? " (Nonaktif)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="target_billing_day">
                Tanggal Siklus (1–31, Opsional)
              </Label>
              <Input
                id="target_billing_day"
                type="number"
                min={1}
                max={31}
                placeholder="Ikuti default grup / fleksibel"
                value={form.billing_day}
                onChange={(e) =>
                  setForm({ ...form, billing_day: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="target_nama_lokasi">
                Nama Lokasi / Mesin <span className="text-rose-600">*</span>
              </Label>
              <Input
                id="target_nama_lokasi"
                placeholder="Contoh: Mesin Parkir Gate Utara"
                value={form.nama_lokasi}
                onChange={(e) =>
                  setForm({ ...form, nama_lokasi: e.target.value })
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="target_customer_no">
                Nomor Tujuan <span className="text-rose-600">*</span>
              </Label>
              <Input
                id="target_customer_no"
                placeholder="Contoh: 081234567890"
                value={form.customer_no}
                onChange={(e) =>
                  setForm({ ...form, customer_no: e.target.value })
                }
                className="font-mono"
                required
              />
            </div>
          </div>

          {/* Searchable SKU Picker */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5 text-slate-900">
                <Package className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Paket / SKU Produk <span className="text-rose-600">*</span>
              </Label>
              <div className="flex items-center gap-1.5">
                <Badge
                  variant="outline"
                  className="font-mono bg-white text-blue-700 border-blue-200"
                >
                  Terpilih: {form.default_sku}
                </Badge>
                {selectedProduct && (
                  <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                    Rp{" "}
                    {roundUpToThousand(
                      Number(selectedProduct.price || 0)
                    ).toLocaleString("id-ID")}
                  </span>
                )}
              </div>
            </div>

            {selectedProduct && (
              <p className="text-xs text-slate-600">
                {selectedProduct.product_name} (Modal provider: Rp{" "}
                {Number(selectedProduct.price || 0).toLocaleString("id-ID")})
              </p>
            )}

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Cari SKU atau nama paket (misal: telkom5gb, TD305, 5GB)..."
                value={skuSearch}
                onChange={(e) => setSkuSearch(e.target.value)}
                className="h-9 bg-white pl-8 text-xs"
              />
            </div>

            <div className="max-h-44 overflow-y-auto space-y-1.5 rounded-lg border border-slate-200 bg-white p-1.5">
              {filteredProducts.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  Tidak ada produk aktif yang cocok dengan pencarian.
                </p>
              ) : (
                filteredProducts.slice(0, 60).map((p) => {
                  const isSelected = form.default_sku === p.buyer_sku_code;
                  const isRec = RECOMMENDED_SKUS.has(p.buyer_sku_code);
                  const rounded =
                    p.rounded_price ?? roundUpToThousand(Number(p.price || 0));

                  return (
                    <button
                      key={p.buyer_sku_code}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, default_sku: p.buyer_sku_code })
                      }
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                        isSelected
                          ? "bg-blue-50 border border-blue-200"
                          : isRec
                          ? "bg-amber-50/40 hover:bg-amber-50 border border-transparent"
                          : "hover:bg-slate-50 border border-transparent"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-slate-900">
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
                          {p.brand && (
                            <span className="text-[11px] text-slate-400">
                              {p.brand}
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
                        {isSelected && (
                          <Check
                            className="h-4 w-4 text-blue-600 shrink-0"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="target_pic_name">Nama PIC (Opsional)</Label>
              <Input
                id="target_pic_name"
                placeholder="Contoh: Pak Budi"
                value={form.pic_name}
                onChange={(e) =>
                  setForm({ ...form, pic_name: e.target.value })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="target_pic_wa">
                No. WA PIC (Referensi, Opsional)
              </Label>
              <Input
                id="target_pic_wa"
                placeholder="Contoh: 0812XXXXXXXX"
                value={form.pic_wa}
                onChange={(e) => setForm({ ...form, pic_wa: e.target.value })}
                className="font-mono"
              />
              <p className="text-[11px] text-slate-400">
                Catatan kontak saja — sistem tidak mengirim WhatsApp otomatis.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="target_keterangan">Keterangan (Opsional)</Label>
            <Input
              id="target_keterangan"
              placeholder="Catatan tambahan perangkat atau lokasi..."
              value={form.keterangan}
              onChange={(e) =>
                setForm({ ...form, keterangan: e.target.value })
              }
            />
          </div>

          {target && (
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
              <Checkbox
                checked={form.is_active}
                onCheckedChange={(checked) =>
                  setForm({ ...form, is_active: Boolean(checked) })
                }
              />
              <span>Target aktif</span>
            </label>
          )}

          <DialogFooter className="border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {target ? "Simpan Perubahan" : "Simpan Target"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
