"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Zap,
  Wifi,
  CheckCircle2,
  Loader2,
  Search,
  MessageCircle,
  Database,
  Pencil,
  Phone,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/layout/page-header";
import { CheckPlnPanel } from "@/components/assets/check-pln-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { useToast } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const INITIAL_FORM = {
  nama_stasiun: "",
  meter_number: "",
  phone_number: "",
  operator_wa: "",
  verified_name: "",
  segment_power: "",
  pln_sku: "pln100",
  orbit_sku: "orbit20",
  provinsi: "",
  kabupaten: "",
  detail_lokasi: "",
  keterangan: "",
};

function AssetsPageContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const showValidasi = searchParams.get("tambah") === "1";
  const [search, setSearch] = useState(() => searchParams.get("q") || "");

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null) {
      setSearch(qParam);
    }
  }, [searchParams]);

  // Edit WA Modal State
  const [editWaModal, setEditWaModal] = useState<{
    open: boolean;
    nama_stasiun: string;
    operator_wa: string;
    pln_id?: number;
    orbit_id?: number;
  }>({
    open: false,
    nama_stasiun: "",
    operator_wa: "",
  });
  const [updatingWa, setUpdatingWa] = useState(false);

  // Form States
  const [saving, setSaving] = useState(false);
  const [verifyingPln, setVerifyingPln] = useState(false);
  const [verifiedPln, setVerifiedPln] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/assets");
      const json = await res.json();
      if (json.success) {
        setAssets(json.data);
      }
    } catch {
      toast({
        title: "Gagal Memuat Aset",
        description: "Tidak dapat mengambil daftar stasiun dari server.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, []);

  const handleSaveOperatorWa = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingWa(true);
    try {
      const res = await fetch("/api/assets/update-operator-wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_stasiun: editWaModal.nama_stasiun,
          operator_wa: editWaModal.operator_wa,
          pln_id: editWaModal.pln_id,
          orbit_id: editWaModal.orbit_id,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setEditWaModal((prev) => ({ ...prev, open: false }));
        toast({
          title: "Kontak Diperbarui",
          description: `Nomor WA operator untuk ${editWaModal.nama_stasiun} telah disimpan.`,
          variant: "success",
        });
        fetchAssets();
      } else {
        toast({
          title: "Gagal Memperbarui",
          description: json.error || "Gagal memperbarui nomor WhatsApp.",
          variant: "error",
        });
      }
    } catch (err: any) {
      toast({
        title: "Kesalahan Sistem",
        description: err.message || "Terjadi kesalahan koneksi.",
        variant: "error",
      });
    } finally {
      setUpdatingWa(false);
    }
  };

  const handleVerifyPln = async () => {
    if (!formData.meter_number) return;
    setVerifyingPln(true);
    setVerifiedPln(false);
    try {
      const res = await fetch("/api/digiflazz/check-pln", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_no: formData.meter_number }),
      });
      const json = await res.json();
      if (json.success) {
        setFormData((prev) => ({
          ...prev,
          verified_name: json.data.customer_name || json.data.name,
          segment_power: json.data.segment_power || "",
        }));
        setVerifiedPln(true);
      } else {
        toast({
          title: "Verifikasi PLN Gagal",
          description:
            json.error ||
            "Nomor pelanggan tidak ditemukan atau sedang gangguan.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Sistem",
        description: "Gagal menghubungi server verifikasi PLN.",
        variant: "error",
      });
    } finally {
      setVerifyingPln(false);
    }
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.meter_number) {
      toast({
        title: "Data Tidak Lengkap",
        description: "ID Pelanggan PLN wajib diisi.",
        variant: "error",
      });
      return;
    }

    if (!verifiedPln) {
      toast({
        title: "Verifikasi Diperlukan",
        description:
          "Silakan verifikasi nomor PLN terlebih dahulu sebelum menyimpan.",
        variant: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const plnRes = await fetch("/api/assets/pln", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_stasiun: formData.nama_stasiun,
          meter_number: formData.meter_number,
          operator_wa: formData.operator_wa,
          customer_name: formData.verified_name,
          segment_power: formData.segment_power,
          default_sku: formData.pln_sku,
          provinsi: formData.provinsi,
          kabupaten: formData.kabupaten,
          detail_lokasi: formData.detail_lokasi,
          keterangan: formData.keterangan,
        }),
      });

      const plnJson = await plnRes.json();
      if (!plnJson.success) {
        throw new Error(plnJson.error || "Gagal menyimpan data PLN");
      }

      if (formData.phone_number) {
        const orbitRes = await fetch("/api/assets/orbit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama_stasiun: formData.nama_stasiun,
            phone_number: formData.phone_number,
            operator_wa: formData.operator_wa,
            default_sku: formData.orbit_sku,
            provinsi: formData.provinsi,
            kabupaten: formData.kabupaten,
            detail_lokasi: formData.detail_lokasi,
            keterangan: formData.keterangan,
          }),
        });
        const orbitJson = await orbitRes.json();
        if (!orbitJson.success) {
          throw new Error(orbitJson.error || "Gagal menyimpan data Orbit");
        }
      }

      toast({
        title: "Aset Tersimpan",
        description: `Stasiun ${formData.nama_stasiun} berhasil didaftarkan.`,
        variant: "success",
      });
      setIsModalOpen(false);
      setFormData(INITIAL_FORM);
      setVerifiedPln(false);
      fetchAssets();
    } catch (err: any) {
      toast({
        title: "Gagal Menyimpan Aset",
        description: err.message || "Terjadi kesalahan saat menyimpan data.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredAssets = assets.filter(
    (a) =>
      a.nama_stasiun.toLowerCase().includes(search.toLowerCase()) ||
      (a.meter_number || "").includes(search) ||
      (a.phone_number || "").includes(search)
  );
  const pagination = usePagination(filteredAssets, 10);

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Data Stasiun"
        description="Kelola 19 stasiun ONLIMO: ID meter PLN, nomor Orbit, lokasi, dan kontak operator."
        actions={
          <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah Stasiun
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[90vh] flex flex-col">
              <DialogHeader className="border-b border-slate-100 px-6 py-4">
                <DialogTitle>Pendaftaran Aset Stasiun</DialogTitle>
                <DialogDescription>
                  ID Pelanggan PLN wajib diverifikasi sebelum data disimpan.
                </DialogDescription>
              </DialogHeader>

              <form
                onSubmit={handleSaveAsset}
                className="flex-1 overflow-y-auto p-6 space-y-5"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="nama_stasiun">Nama Stasiun / Lokasi</Label>
                  <Input
                    id="nama_stasiun"
                    placeholder="Contoh: Pos Pantau A - Jakarta"
                    value={formData.nama_stasiun}
                    onChange={(e) =>
                      setFormData({ ...formData, nama_stasiun: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="meter_number">
                    ID Pelanggan PLN <span className="text-rose-600">*</span>
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="meter_number"
                      placeholder="Masukkan 11-12 digit ID PLN"
                      value={formData.meter_number}
                      onChange={(e) => {
                        setFormData({
                          ...formData,
                          meter_number: e.target.value,
                          verified_name: "",
                          segment_power: "",
                        });
                        setVerifiedPln(false);
                      }}
                      className="font-mono"
                      required
                    />
                    <Button
                      type="button"
                      variant={verifiedPln ? "secondary" : "outline"}
                      onClick={handleVerifyPln}
                      disabled={verifyingPln || !formData.meter_number}
                      className={cn(
                        "shrink-0",
                        verifiedPln &&
                        "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      )}
                    >
                      {verifyingPln ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : verifiedPln ? (
                        "Terverifikasi"
                      ) : (
                        "Verifikasi"
                      )}
                    </Button>
                  </div>
                  {verifiedPln && (
                    <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {formData.verified_name}
                        </p>
                        {formData.segment_power && (
                          <p className="text-xs text-emerald-700">
                            {formData.segment_power}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="pln_sku">SKU PLN (Default)</Label>
                    <select
                      id="pln_sku"
                      className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      value={formData.pln_sku}
                      onChange={(e) =>
                        setFormData({ ...formData, pln_sku: e.target.value })
                      }
                    >
                      <option value="pln50">PLN 50.000</option>
                      <option value="pln100">PLN 100.000</option>
                      <option value="pln200">PLN 200.000</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone_number">Nomor Orbit (Opsional)</Label>
                    <Input
                      id="phone_number"
                      placeholder="Contoh: 0812XXXXXXXX"
                      value={formData.phone_number}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          phone_number: e.target.value,
                        })
                      }
                      className="font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="operator_wa">
                    Nomor WA Penanggung Jawab <span className="text-rose-600">*</span>
                  </Label>
                  <Input
                    id="operator_wa"
                    placeholder="Contoh: 0878XXXXXXXX"
                    value={formData.operator_wa}
                    onChange={(e) =>
                      setFormData({ ...formData, operator_wa: e.target.value })
                    }
                    className="font-mono"
                    required
                  />
                </div>

                <div className="border-t border-slate-100 pt-4 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Informasi Lokasi (Untuk Laporan PDF)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="provinsi">Provinsi</Label>
                      <Input
                        id="provinsi"
                        placeholder="Contoh: Jawa Barat"
                        value={formData.provinsi}
                        onChange={(e) =>
                          setFormData({ ...formData, provinsi: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="kabupaten">Kabupaten / Kota</Label>
                      <Input
                        id="kabupaten"
                        placeholder="Contoh: Kabupaten Bandung"
                        value={formData.kabupaten}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            kabupaten: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="detail_lokasi">Detail Lokasi</Label>
                      <Input
                        id="detail_lokasi"
                        placeholder="Contoh: Bendungan Mamak"
                        value={formData.detail_lokasi}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            detail_lokasi: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="keterangan">Keterangan</Label>
                      <Input
                        id="keterangan"
                        placeholder="Contoh: Daya pompa 1.5 HP"
                        value={formData.keterangan}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            keterangan: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                <DialogFooter className="border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsModalOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={saving || !verifiedPln}>
                    {saving && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    Simpan Aset
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {showValidasi && (
        <section aria-labelledby="validasi-title" className="space-y-3">
          <h2 id="validasi-title" className="text-lg font-semibold">Validasi ID PLN</h2>
          <CheckPlnPanel />
        </section>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Cari stasiun, ID Pelanggan, atau nomor Orbit..."
              className="pl-10"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                pagination.setPage(1);
              }}
            />
          </div>
          <Badge variant="secondary" className="tabular-nums w-fit">
            {filteredAssets.length} Stasiun Terdaftar
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Stasiun / Lokasi</TableHead>
                  <TableHead>Detail PLN</TableHead>
                  <TableHead>SKU PLN</TableHead>
                  <TableHead>Detail Orbit</TableHead>
                  <TableHead>SKU Orbit</TableHead>
                  <TableHead>Kontak Operator</TableHead>
                  <TableHead className="text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7} className="px-6 py-4">
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredAssets.length > 0 ? (
                  pagination.paginatedItems.map((asset, idx) => (
                    <TableRow key={asset.pln_id || asset.orbit_id || idx}>
                      <TableCell className="pl-6">
                        <p className="font-semibold text-slate-900">
                          {asset.nama_stasiun}
                        </p>
                        {(asset.detail_lokasi || asset.kabupaten) && (
                          <p className="text-xs text-slate-500">
                            {asset.detail_lokasi || asset.kabupaten}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        {asset.meter_number ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Zap
                                className="h-3.5 w-3.5 text-amber-600 shrink-0"
                                aria-hidden="true"
                              />
                              <code className="font-mono text-xs font-medium text-slate-900">
                                {asset.meter_number}
                              </code>
                            </div>
                            <p className="text-xs text-slate-500 truncate max-w-[160px]">
                              {asset.customer_name || "Meteran Listrik"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {asset.meter_number ? (
                          <Badge
                            variant="outline"
                            className="font-mono bg-amber-50 text-amber-800 border-amber-200"
                          >
                            {asset.pln_sku || "pln100"}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {asset.phone_number ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Wifi
                                className="h-3.5 w-3.5 text-blue-600 shrink-0"
                                aria-hidden="true"
                              />
                              <code className="font-mono text-xs font-medium text-slate-900">
                                {asset.phone_number}
                              </code>
                            </div>
                            <p className="text-xs text-slate-500">Modem Orbit</p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {asset.phone_number ? (
                          <Badge
                            variant="outline"
                            className="font-mono bg-blue-50 text-blue-700 border-blue-200"
                          >
                            {asset.orbit_sku || "orbit20"}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() =>
                            setEditWaModal({
                              open: true,
                              nama_stasiun: asset.nama_stasiun,
                              operator_wa: asset.operator_wa || "",
                              pln_id: asset.pln_id,
                              orbit_id: asset.orbit_id,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-slate-100 transition-colors"
                          title="Klik untuk ubah nomor WhatsApp"
                        >
                          <MessageCircle
                            className="h-4 w-4 text-emerald-600 shrink-0"
                            aria-hidden="true"
                          />
                          <span
                            className={cn(
                              "font-mono text-xs",
                              asset.operator_wa
                                ? "font-medium text-slate-800"
                                : "text-rose-600"
                            )}
                          >
                            {asset.operator_wa || "Belum ada WA"}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Edit kontak WA ${asset.nama_stasiun}`}
                          onClick={() =>
                            setEditWaModal({
                              open: true,
                              nama_stasiun: asset.nama_stasiun,
                              operator_wa: asset.operator_wa || "",
                              pln_id: asset.pln_id,
                              orbit_id: asset.orbit_id,
                            })
                          }
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit WA
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="p-0">
                      <EmptyState
                        icon={Database}
                        title="Tidak ada stasiun ditemukan"
                        description="Sesuaikan kata kunci pencarian atau daftarkan stasiun baru."
                        action={
                          <Button
                            variant="outline"
                            onClick={() => setIsModalOpen(true)}
                          >
                            Daftarkan Stasiun Baru
                          </Button>
                        }
                      />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {!loading && (
            <TablePagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              itemLabel="stasiun"
            />
          )}
        </CardContent>
      </Card>

      {/* Edit Operator WA Modal */}
      <Dialog
        open={editWaModal.open}
        onOpenChange={(open) => setEditWaModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Edit Nomor Kontak WA
            </DialogTitle>
            <DialogDescription>
              Perbarui nomor WhatsApp operator untuk stasiun{" "}
              <strong className="text-slate-900">
                {editWaModal.nama_stasiun}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveOperatorWa} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit_operator_wa">Nomor WhatsApp Operator</Label>
              <Input
                id="edit_operator_wa"
                placeholder="Contoh: 0878XXXXXXXX atau 628XXXXXXXX"
                value={editWaModal.operator_wa}
                onChange={(e) =>
                  setEditWaModal({
                    ...editWaModal,
                    operator_wa: e.target.value,
                  })
                }
                className="font-mono"
                required
              />
              <p className="text-xs text-slate-500">
                Gunakan awalan 08... atau 628...
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setEditWaModal((prev) => ({ ...prev, open: false }))
                }
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={updatingWa || !editWaModal.operator_wa.trim()}
              >
                {updatingWa && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                Simpan Nomor WA
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AssetsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <AssetsPageContent />
    </Suspense>
  );
}
