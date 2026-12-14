"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useToast } from "@/components/ui/toast";
import {
  Search,
  Zap,
  Save,
  AlertCircle,
  Loader2,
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

export default function CheckPlnPage() {
  const { toast } = useToast();
  const [customerNo, setCustomerNo] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // For Saving Asset
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [namaLokasi, setNamaLokasi] = useState("");
  const [waOperator, setWaOperator] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerNo.trim()) return;

    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const res = await fetch("/api/digiflazz/check-pln", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_no: customerNo.trim() }),
      });

      const data = await res.json();
      if (data.success) {
        setResult(data.data);
      } else {
        setError(data.error || "Gagal memvalidasi ID PLN.");
      }
    } catch {
      setError("Terjadi kesalahan koneksi ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaLokasi.trim() || !waOperator.trim()) {
      toast({
        title: "Data Belum Lengkap",
        description: "Mohon lengkapi Nama Lokasi dan Nomor WA Operator.",
        variant: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/assets/pln", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_stasiun: namaLokasi.trim(),
          meter_number: result.customer_no,
          operator_wa: waOperator.trim(),
          customer_name: result.name || result.customer_name,
          segment_power: result.segment_power,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast({
          title: "Aset Disimpan",
          description: `Stasiun ${namaLokasi.trim()} berhasil ditambahkan ke database.`,
          variant: "success",
        });
        setSaveDialogOpen(false);
        setCustomerNo("");
        setResult(null);
        setNamaLokasi("");
        setWaOperator("");
      } else {
        toast({
          title: "Gagal Menyimpan Aset",
          description: data.error || "Terjadi kesalahan saat menyimpan aset.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Kesalahan Koneksi",
        description: "Terjadi kesalahan saat menghubungi server.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Validasi ID PLN"
        description="Periksa data pelanggan dan segmen daya meteran listrik PLN Prabayar secara langsung."
      />

      <div className="max-w-2xl space-y-6">
        <Card>
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Cek ID Pelanggan / Nomor Meter
            </CardTitle>
            <CardDescription>
              Masukkan 11 hingga 12 digit nomor meter PLN untuk verifikasi.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleCheck}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="customerNo" className="sr-only">
                  ID Pelanggan / Nomor Meter
                </Label>
                <Input
                  id="customerNo"
                  placeholder="Contoh: 14080123456"
                  value={customerNo}
                  onChange={(e) => setCustomerNo(e.target.value)}
                  className="font-mono"
                />
              </div>
              <Button
                type="submit"
                disabled={loading || !customerNo.trim()}
                className="shrink-0"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                {loading ? "Memeriksa..." : "Cek ID"}
              </Button>
            </form>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
              >
                <AlertCircle
                  className="h-4 w-4 mt-0.5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <Card>
            <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base">
                  Hasil Validasi Pelanggan
                </CardTitle>
                <CardDescription>
                  Data ditemukan dari layanan inquiry PLN Prabayar.
                </CardDescription>
              </div>
              <StatusBadge status="SUCCESS" label="Valid" />
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">
                    Nama Pelanggan
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {result.name || result.customer_name || "-"}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">
                    ID Pelanggan
                  </p>
                  <p className="font-mono text-sm font-semibold text-slate-900">
                    {result.customer_no}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">
                    Tarif / Daya
                  </p>
                  <p className="text-sm font-semibold text-emerald-700">
                    {result.segment_power || "-"}
                  </p>
                </div>
              </div>

              <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full">
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Simpan ke Database Aset
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Daftarkan Aset Baru</DialogTitle>
                    <DialogDescription>
                      Tambahkan meteran atas nama{" "}
                      <strong className="text-slate-900">
                        {result.customer_name || result.name}
                      </strong>{" "}
                      ke daftar stasiun monitoring.
                    </DialogDescription>
                  </DialogHeader>

                  <form onSubmit={handleSaveAsset} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="lokasi">Nama Lokasi / Stasiun</Label>
                      <Input
                        id="lokasi"
                        placeholder="Contoh: Pos Pantau Banjir Gedebage"
                        value={namaLokasi}
                        onChange={(e) => setNamaLokasi(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wa">WhatsApp Penanggung Jawab</Label>
                      <Input
                        id="wa"
                        placeholder="Contoh: 0812XXXXXXXX"
                        value={waOperator}
                        onChange={(e) => setWaOperator(e.target.value)}
                        className="font-mono"
                        required
                      />
                    </div>

                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setSaveDialogOpen(false)}
                      >
                        Batal
                      </Button>
                      <Button type="submit" disabled={saving}>
                        {saving && (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        )}
                        Daftarkan Stasiun
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
