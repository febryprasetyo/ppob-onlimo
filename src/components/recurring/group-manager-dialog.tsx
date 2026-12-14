"use client";

import { useState, useMemo } from "react";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  FolderKanban,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Loader2,
  X,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface RecurringGroup {
  id: number;
  name: string;
  code?: string | null;
  description?: string | null;
  default_sku: string;
  default_billing_day?: number | null;
  is_active: boolean | number;
  active_target_count?: number;
  paid_this_month_count?: number;
}

export interface RecurringProduct {
  buyer_sku_code: string;
  product_name: string;
  category?: string | null;
  brand?: string | null;
  price: number;
  rounded_price?: number;
}

interface GroupManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: RecurringGroup[];
  products: RecurringProduct[];
  onSuccess: () => void;
}

const INITIAL_GROUP_FORM = {
  name: "",
  code: "",
  description: "",
  default_sku: "telkom5gb",
  default_billing_day: "",
  is_active: true,
};

const RECOMMENDED_SKUS = new Set(["telkom5gb", "TD305"]);

export function GroupManagerDialog({
  open,
  onOpenChange,
  groups,
  products,
  onSuccess,
}: GroupManagerDialogProps) {
  const { toast } = useToast();
  const [editingGroup, setEditingGroup] = useState<RecurringGroup | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_GROUP_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<RecurringGroup | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      const aRec = RECOMMENDED_SKUS.has(a.buyer_sku_code) ? 0 : 1;
      const bRec = RECOMMENDED_SKUS.has(b.buyer_sku_code) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return a.product_name.localeCompare(b.product_name);
    });
  }, [products]);

  const startCreate = () => {
    setEditingGroup(null);
    setForm(INITIAL_GROUP_FORM);
    setShowForm(true);
  };

  const startEdit = (group: RecurringGroup) => {
    setEditingGroup(group);
    setForm({
      name: group.name || "",
      code: group.code || "",
      description: group.description || "",
      default_sku: group.default_sku || "telkom5gb",
      default_billing_day:
        group.default_billing_day !== null &&
        group.default_billing_day !== undefined
          ? String(group.default_billing_day)
          : "",
      is_active: Boolean(group.is_active),
    });
    setShowForm(true);
  };

  const cancelForm = () => {
    setEditingGroup(null);
    setForm(INITIAL_GROUP_FORM);
    setShowForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      toast({
        title: "Nama Grup Wajib Diisi",
        description: "Masukkan nama grup atau proyek terlebih dahulu.",
        variant: "error",
      });
      return;
    }

    let billingDay: number | null = null;
    if (form.default_billing_day.trim() !== "") {
      const parsed = Number(form.default_billing_day.trim());
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        toast({
          title: "Tanggal Jatuh Tempo Tidak Valid",
          description: "Tanggal siklus harus berupa angka bulat antara 1 hingga 31.",
          variant: "error",
        });
        return;
      }
      billingDay = parsed;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        code: form.code.trim() || null,
        description: form.description.trim() || null,
        default_sku: form.default_sku.trim() || "telkom5gb",
        default_billing_day: billingDay,
        is_active: form.is_active,
      };

      const url = editingGroup
        ? `/api/recurring/groups/${editingGroup.id}`
        : "/api/recurring/groups";
      const method = editingGroup ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (res.ok && json.success !== false) {
        toast({
          title: editingGroup ? "Grup Diperbarui" : "Grup Ditambahkan",
          description: `Grup "${trimmedName}" berhasil disimpan.`,
          variant: "success",
        });
        cancelForm();
        onSuccess();
      } else {
        toast({
          title: "Gagal Menyimpan Grup",
          description: json.error || "Terjadi kesalahan saat menyimpan grup.",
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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/recurring/groups/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.success !== false) {
        toast({
          title: "Grup Diproses",
          description:
            json.message ||
            `Grup "${deleteTarget.name}" telah dinonaktifkan atau dihapus.`,
          variant: "success",
        });
        setDeleteTarget(null);
        onSuccess();
      } else {
        toast({
          title: "Gagal Menghapus Grup",
          description: json.error || "Grup gagal dinonaktifkan/dihapus.",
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
      setDeleting(false);
    }
  };

  const handleActivateGroup = async (group: RecurringGroup) => {
    setTogglingId(group.id);
    try {
      const res = await fetch(`/api/recurring/groups/${group.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: true }),
      });
      const json = await res.json();
      if (res.ok && json.success !== false) {
        toast({
          title: "Grup Diaktifkan",
          description: `Grup "${group.name}" aktif kembali.`,
          variant: "success",
        });
        onSuccess();
      } else {
        toast({
          title: "Gagal Mengaktifkan",
          description: json.error || "Tidak dapat mengaktifkan grup.",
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
      setTogglingId(null);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) cancelForm();
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-2xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="border-b border-slate-100 px-6 py-4">
            <div className="flex items-center justify-between pr-8">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  <FolderKanban className="h-5 w-5 text-blue-600" aria-hidden="true" />
                  Kelola Grup / Proyek
                </DialogTitle>
                <DialogDescription className="mt-0.5">
                  Atur pengelompokan target layanan berkala, SKU default, dan jadwal siklus.
                </DialogDescription>
              </div>
              {!showForm && (
                <Button type="button" size="sm" onClick={startCreate}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Grup Baru
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {showForm && (
              <form
                onSubmit={handleSubmit}
                className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {editingGroup ? `Edit Grup: ${editingGroup.name}` : "Tambah Grup Baru"}
                  </h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={cancelForm}
                    aria-label="Tutup form grup"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="group_name">
                      Nama Grup <span className="text-rose-600">*</span>
                    </Label>
                    <Input
                      id="group_name"
                      placeholder="Contoh: Paket Data Mesin"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="group_code">Kode Grup (Opsional)</Label>
                    <Input
                      id="group_code"
                      placeholder="Contoh: NON-ONLIMO"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="group_default_sku">SKU Default Grup</Label>
                    <select
                      id="group_default_sku"
                      value={form.default_sku}
                      onChange={(e) =>
                        setForm({ ...form, default_sku: e.target.value })
                      }
                      className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    >
                      {!sortedProducts.some(
                        (p) => p.buyer_sku_code === form.default_sku
                      ) &&
                        form.default_sku && (
                          <option value={form.default_sku}>
                            {form.default_sku}
                          </option>
                        )}
                      {sortedProducts.map((p) => (
                        <option key={p.buyer_sku_code} value={p.buyer_sku_code}>
                          {RECOMMENDED_SKUS.has(p.buyer_sku_code) ? "★ " : ""}
                          {p.buyer_sku_code} — {p.product_name} (Rp{" "}
                          {Number(p.price || 0).toLocaleString("id-ID")})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="group_billing_day">
                      Default Tanggal Siklus (1–31)
                    </Label>
                    <Input
                      id="group_billing_day"
                      type="number"
                      min={1}
                      max={31}
                      placeholder="Kosongkan jika fleksibel"
                      value={form.default_billing_day}
                      onChange={(e) =>
                        setForm({ ...form, default_billing_day: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="group_description">Deskripsi (Opsional)</Label>
                  <Input
                    id="group_description"
                    placeholder="Catatan singkat kegunaan grup ini..."
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </div>

                {editingGroup && (
                  <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <Checkbox
                      checked={form.is_active}
                      onCheckedChange={(checked) =>
                        setForm({ ...form, is_active: Boolean(checked) })
                      }
                    />
                    <span>Grup aktif</span>
                  </label>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cancelForm}
                    disabled={saving}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    {editingGroup ? "Simpan Perubahan" : "Buat Grup"}
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {groups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  Belum ada grup layanan berkala. Klik &ldquo;Grup Baru&rdquo; untuk membuat.
                </div>
              ) : (
                groups.map((g) => {
                  const isActive = Boolean(g.is_active);
                  const isRec = RECOMMENDED_SKUS.has(g.default_sku);
                  return (
                    <div
                      key={g.id}
                      className={cn(
                        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 transition-colors",
                        isActive
                          ? "border-slate-200 bg-white"
                          : "border-slate-200 bg-slate-50/80 opacity-75"
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {g.name}
                          </span>
                          {g.code && (
                            <Badge variant="outline" className="font-mono text-[11px]">
                              {g.code}
                            </Badge>
                          )}
                          {!isActive && (
                            <Badge variant="secondary" className="text-[11px]">
                              Nonaktif
                            </Badge>
                          )}
                        </div>

                        {g.description && (
                          <p className="text-xs text-slate-500 line-clamp-2">
                            {g.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 pt-0.5">
                          <span className="inline-flex items-center gap-1">
                            SKU Default:{" "}
                            <span
                              className={cn(
                                "font-mono font-semibold px-1.5 py-0.5 rounded",
                                isRec
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-slate-100 text-slate-700"
                              )}
                            >
                              {isRec && (
                                <Star
                                  className="inline h-3 w-3 mr-0.5 text-amber-500 fill-amber-500"
                                  aria-hidden="true"
                                />
                              )}
                              {g.default_sku}
                            </span>
                          </span>
                          <span>
                            Siklus:{" "}
                            <strong>
                              {g.default_billing_day
                                ? `Tgl ${g.default_billing_day}`
                                : "Fleksibel"}
                            </strong>
                          </span>
                          {typeof g.active_target_count === "number" && (
                            <span className="tabular-nums">
                              Target aktif: <strong>{g.active_target_count}</strong>
                              {typeof g.paid_this_month_count === "number" &&
                                ` (${g.paid_this_month_count} terisi bln ini)`}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => startEdit(g)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        {isActive ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 border-rose-200"
                            onClick={() => setDeleteTarget(g)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Nonaktifkan
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={togglingId === g.id}
                            onClick={() => handleActivateGroup(g)}
                          >
                            {togglingId === g.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Aktifkan
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(nextOpen) => !nextOpen && setDeleteTarget(null)}
        title="Nonaktifkan / Hapus Grup?"
        description={
          deleteTarget
            ? `Grup "${deleteTarget.name}" akan dihapus permanen jika belum memiliki target/transaksi, atau dinonaktifkan jika sudah pernah digunakan.`
            : ""
        }
        confirmLabel="Ya, Lanjutkan"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
