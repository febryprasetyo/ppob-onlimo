"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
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
  Send,
  Users,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Zap,
  Wifi,
  RefreshCw,
  Clock,
  Check,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  PhoneCall,
  CheckSquare,
  Square,
  Info,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface StationContact {
  id: string;
  nama_stasiun: string;
  operator_wa: string;
  meter_number?: string;
  phone_number?: string;
  provinsi?: string;
  kabupaten?: string;
  detail_lokasi?: string;
  keterangan?: string;
  has_pln?: boolean;
  has_orbit?: boolean;
}

interface SendResult {
  nama_stasiun: string;
  operator_wa: string;
  success: boolean;
  error?: string;
}

const TEMPLATES = [
  {
    title: "Pemeliharaan Rutin Stasiun",
    tag: "Maintenance",
    text: `Halo Rekan Operator {nama_stasiun},

Diberitahukan bahwa akan dilakukan pemeliharaan sistem rutin pada stasiun {nama_stasiun} ({detail_lokasi}) pada hari {tanggal}.

Mohon pastikan perangkat Onlimo tetap terhubung dan laporkan jika terdapat kendala operasional di lokasi.

Terima kasih atas kerja samanya.
Tim Operasional PPOB Onlimo`,
  },
  {
    title: "Pengingat Pengecekan Token & Orbit",
    tag: "Operasional",
    text: `Selamat siang Rekan Operator {nama_stasiun},

Diingatkan untuk melakukan pengecekan berkala terhadap status listrik PLN dan jaringan internet Orbit di stasiun {nama_stasiun}.

Detail Lokasi: {detail_lokasi}, {kabupaten}
Nomor ID PLN: {meter_number}
Nomor Orbit: {phone_number}

Jika ada kendala kwh meter atau konektivitas, mohon segera konfirmasi ke tim kami. Terima kasih.`,
  },
  {
    title: "Pemberitahuan Umum / Informasi Terkini",
    tag: "Pengumuman",
    text: `Halo Rekan Operator {nama_stasiun},

[TULIS PESAN PENGUMUMAN DI SINI]

Tanggal: {tanggal} ({waktu})
Lokasi: {nama_stasiun}

Terima kasih atas perhatian dan kerja samanya.
PPOB Onlimo System`,
  },
];

export default function WaBlastPage() {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  const [contacts, setContacts] = useState<StationContact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [message, setMessage] = useState<string>(TEMPLATES[0].text);
  const [delayMs, setDelayMs] = useState<number>(1200);

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | "has_wa" | "no_wa">(
    "all"
  );

  const [isSending, setIsSending] = useState(false);
  const [sendProgress, setSendProgress] = useState(0);
  const [sendResults, setSendResults] = useState<SendResult[]>([]);
  const [sendingLogs, setSendingLogs] = useState<
    Array<{ text: string; time: string; type: "info" | "success" | "error" }>
  >([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showFinishedModal, setShowFinishedModal] = useState(false);

  const fetchContacts = async () => {
    setLoadingContacts(true);
    try {
      const res = await fetch("/api/wa-blast/contacts");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setContacts(json.data);
        const initialSelected = new Set<string>();
        json.data.forEach((c: StationContact) => {
          if (c.operator_wa && c.operator_wa.trim().length >= 6) {
            initialSelected.add(c.nama_stasiun);
          }
        });
        setSelectedIds(initialSelected);
      }
    } catch {
      toast({
        title: "Gagal Memuat Kontak",
        description: "Tidak dapat mengambil daftar kontak stasiun.",
        variant: "error",
      });
    } finally {
      setLoadingContacts(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      const q = search.toLowerCase();
      const matchSearch =
        c.nama_stasiun.toLowerCase().includes(q) ||
        c.operator_wa.includes(search) ||
        (c.kabupaten && c.kabupaten.toLowerCase().includes(q)) ||
        (c.detail_lokasi && c.detail_lokasi.toLowerCase().includes(q));

      if (!matchSearch) return false;

      const hasWa = Boolean(c.operator_wa && c.operator_wa.trim().length >= 6);
      if (filterType === "has_wa") return hasWa;
      if (filterType === "no_wa") return !hasWa;
      return true;
    });
  }, [contacts, search, filterType]);

  const contactPagination = usePagination(filteredContacts, 10);

  const selectedContactsList = useMemo(() => {
    return contacts.filter((c) => selectedIds.has(c.nama_stasiun));
  }, [contacts, selectedIds]);

  const validSelectedRecipients = useMemo(() => {
    return selectedContactsList.filter(
      (c) => c.operator_wa && c.operator_wa.trim().length >= 6
    );
  }, [selectedContactsList]);

  const toggleContact = (stationName: string) => {
    const next = new Set(selectedIds);
    if (next.has(stationName)) {
      next.delete(stationName);
    } else {
      next.add(stationName);
    }
    setSelectedIds(next);
  };

  const handleSelectAll = () => {
    const next = new Set(selectedIds);
    filteredContacts.forEach((c) => {
      if (c.operator_wa && c.operator_wa.trim().length >= 6) {
        next.add(c.nama_stasiun);
      }
    });
    setSelectedIds(next);
  };

  const handleDeselectAll = () => {
    const next = new Set(selectedIds);
    filteredContacts.forEach((c) => {
      next.delete(c.nama_stasiun);
    });
    setSelectedIds(next);
  };

  const insertTag = (tag: string) => {
    setMessage((prev) => prev + " " + tag);
  };

  const sampleContact = selectedContactsList[0] ||
    contacts[0] || {
    nama_stasiun: "Pos Pantau Bendungan Mamak",
    operator_wa: "087812345678",
    detail_lokasi: "Bendungan Mamak",
    kabupaten: "Sumbawa",
    meter_number: "532109876543",
    phone_number: "081298765432",
  };

  const previewMessage = useMemo(() => {
    const now = new Date();
    const tanggal = now.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const waktu =
      now.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB";

    return message
      .replace(
        /{nama_stasiun}/gi,
        sampleContact.nama_stasiun || "Pos Pantau Bendungan"
      )
      .replace(
        /{operator_wa}/gi,
        sampleContact.operator_wa || "0878XXXXXXXX"
      )
      .replace(/{nomor_wa}/gi, sampleContact.operator_wa || "0878XXXXXXXX")
      .replace(/{meter_number}/gi, sampleContact.meter_number || "532109876543")
      .replace(/{phone_number}/gi, sampleContact.phone_number || "081298765432")
      .replace(
        /{detail_lokasi}/gi,
        sampleContact.detail_lokasi || "Lokasi Unit"
      )
      .replace(/{kabupaten}/gi, sampleContact.kabupaten || "Kabupaten")
      .replace(/{tanggal}/gi, tanggal)
      .replace(/{waktu}/gi, waktu);
  }, [message, sampleContact]);

  const addLog = (
    text: string,
    type: "info" | "success" | "error" = "info"
  ) => {
    const time = new Date().toLocaleTimeString("id-ID");
    setSendingLogs((prev) => [{ text, time, type }, ...prev]);
  };

  const startBlast = async () => {
    setShowConfirmModal(false);
    setIsSending(true);
    setSendProgress(0);
    setSendResults([]);
    setSendingLogs([]);

    const recipients = validSelectedRecipients.map((c) => ({
      nama_stasiun: c.nama_stasiun,
      operator_wa: c.operator_wa,
      meter_number: c.meter_number,
      phone_number: c.phone_number,
      detail_lokasi: c.detail_lokasi,
      kabupaten: c.kabupaten,
      provinsi: c.provinsi,
    }));

    addLog(
      `Memulai pengiriman WA Blast ke ${recipients.length} stasiun...`,
      "info"
    );

    try {
      const res = await fetch("/api/wa-blast/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients,
          message,
          delayMs,
        }),
      });

      const json = await res.json();

      if (json.success) {
        setSendResults(json.results || []);
        setSendProgress(100);
        addLog(
          `Broadcast selesai. Berhasil: ${json.summary.successCount}, Gagal: ${json.summary.failedCount}`,
          "success"
        );
        setShowFinishedModal(true);
      } else {
        addLog(
          `Gagal memproses broadcast: ${json.error || "Unknown error"}`,
          "error"
        );
        toast({
          title: "Broadcast Gagal",
          description: json.error || "Gagal memproses broadcast.",
          variant: "error",
        });
      }
    } catch (err: any) {
      addLog(`Terjadi kesalahan sistem: ${err.message}`, "error");
      toast({
        title: "Kesalahan Jaringan",
        description: "Terjadi kesalahan jaringan saat mengirim broadcast.",
        variant: "error",
      });
    } finally {
      setIsSending(false);
    }
  };

  const contactsWithWaCount = contacts.filter((c) =>
    Boolean(c.operator_wa)
  ).length;

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Pesan WA Operator"
        description="Kirim pengumuman atau pengingat operasional secara massal ke operator stasiun."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="tabular-nums">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {contacts.length} Stasiun
            </Badge>
            <Badge
              variant="outline"
              className="bg-emerald-50 text-emerald-700 border-emerald-200 tabular-nums"
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              {contactsWithWaCount} Ada WA
            </Badge>
            <Badge
              variant="outline"
              className="bg-blue-50 text-blue-700 border-blue-200 tabular-nums"
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {validSelectedRecipients.length} Terpilih
            </Badge>
          </div>
        }
      />

      {/* Stepper */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            step: 1 as const,
            title: "Susun Pesan",
            desc: "Tulis template & variabel",
          },
          {
            step: 2 as const,
            title: "Pilih Kontak",
            desc: `${validSelectedRecipients.length} stasiun terpilih`,
          },
          {
            step: 3 as const,
            title: "Konfirmasi & Kirim",
            desc: "Jalankan pengiriman batch",
          },
        ].map((item) => {
          const isActive = currentStep === item.step;
          return (
            <button
              key={item.step}
              type="button"
              disabled={isSending}
              onClick={() => setCurrentStep(item.step)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed",
                isActive
                  ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold tabular-nums",
                  isActive
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600"
                )}
              >
                {item.step}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {item.title}
                </p>
                <p className="text-xs text-slate-500 truncate">{item.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* STEP 1: MENAMBAHKAN PESAN */}
      {currentStep === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare
                    className="h-4 w-4 text-blue-600"
                    aria-hidden="true"
                  />
                  Susun Pesan Broadcast
                </CardTitle>
                <CardDescription>
                  Ketik pesan atau pilih template siap pakai di bawah ini.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Pilih Template Cepat</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {TEMPLATES.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setMessage(tpl.text)}
                        className={cn(
                          "flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-colors",
                          message === tpl.text
                            ? "border-blue-600 bg-blue-50/50 text-blue-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        )}
                      >
                        <Badge variant="secondary" className="w-fit">
                          {tpl.tag}
                        </Badge>
                        <span className="text-xs font-semibold line-clamp-2">
                          {tpl.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Variabel Dinamis (Klik untuk menyisipkan)</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { tag: "{nama_stasiun}", label: "Nama Stasiun" },
                      { tag: "{operator_wa}", label: "No. WA" },
                      { tag: "{detail_lokasi}", label: "Detail Lokasi" },
                      { tag: "{kabupaten}", label: "Kabupaten" },
                      { tag: "{meter_number}", label: "ID PLN" },
                      { tag: "{phone_number}", label: "No. Orbit" },
                      { tag: "{tanggal}", label: "Tanggal" },
                      { tag: "{waktu}", label: "Waktu" },
                    ].map((item) => (
                      <Button
                        key={item.tag}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => insertTag(item.tag)}
                      >
                        + {item.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="message_content">
                      Isi Pesan WhatsApp <span className="text-rose-600">*</span>
                    </Label>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {message.length} Karakter
                    </span>
                  </div>
                  <textarea
                    id="message_content"
                    rows={10}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan pesan broadcast yang akan dikirim..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-3.5 font-mono text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-y"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Variabel akan terisi otomatis sesuai data tiap stasiun.
                  </p>
                  <Button
                    onClick={() => setCurrentStep(2)}
                    disabled={!message.trim()}
                  >
                    Pilih Kontak Stasiun
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card className="overflow-hidden">
              <div className="bg-[#075e54] px-5 py-4 text-white flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 font-bold text-white">
                  {sampleContact.nama_stasiun.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-sm">
                    {sampleContact.nama_stasiun}
                  </p>
                  <p className="truncate text-xs text-emerald-100">
                    {sampleContact.operator_wa || "Online"} (Operator)
                  </p>
                </div>
              </div>

              <CardContent className="bg-[#efeae2] min-h-[400px] flex flex-col justify-between p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-center">
                    <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-2xs">
                      Preview Tampilan Pesan
                    </span>
                  </div>

                  <div className="flex justify-end">
                    <div className="max-w-[90%] rounded-xl rounded-tr-none border border-emerald-200/70 bg-[#dcf8c6] p-3.5 text-sm leading-relaxed text-slate-900 whitespace-pre-wrap shadow-xs">
                      <p>
                        {previewMessage || "Belum ada pesan yang ditulis..."}
                      </p>
                      <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-slate-500">
                        <span>
                          {new Date().toLocaleTimeString("id-ID", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <Check
                          className="h-3.5 w-3.5 text-blue-600"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white/95 p-3 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">
                    Contoh Data Target: {sampleContact.nama_stasiun}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                    WA: {sampleContact.operator_wa || "-"} •{" "}
                    {sampleContact.detail_lokasi || "-"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* STEP 2: MEMILIH KONTAK STASIUN */}
      {currentStep === 2 && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle>Pilih Kontak Stasiun Tujuan</CardTitle>
                <CardDescription>
                  Nomor diambil dari data WhatsApp penanggung jawab pada masing-masing aset.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                >
                  <CheckSquare className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Pilih Semua (
                  {
                    filteredContacts.filter((c) => Boolean(c.operator_wa))
                      .length
                  }
                  )
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDeselectAll}
                >
                  <Square className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  Batalkan Pilihan
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  placeholder="Cari nama stasiun, nomor WA, atau lokasi..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    contactPagination.setPage(1);
                  }}
                  className="pl-10"
                />
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-1 gap-1 w-fit">
                <button
                  type="button"
                  onClick={() => {
                    setFilterType("all");
                    contactPagination.setPage(1);
                  }}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    filterType === "all"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  Semua ({contacts.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterType("has_wa");
                    contactPagination.setPage(1);
                  }}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    filterType === "has_wa"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  Ada WA ({contactsWithWaCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterType("no_wa");
                    contactPagination.setPage(1);
                  }}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    filterType === "no_wa"
                      ? "bg-white text-rose-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  Tanpa WA ({contacts.length - contactsWithWaCount})
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 pl-6">Pilih</TableHead>
                    <TableHead>Nama Stasiun</TableHead>
                    <TableHead>Nomor WA Operator</TableHead>
                    <TableHead>Lokasi</TableHead>
                    <TableHead>Tipe Aset</TableHead>
                    <TableHead className="text-center pr-6">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingContacts ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={6} className="px-6 py-4">
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : filteredContacts.length > 0 ? (
                    contactPagination.paginatedItems.map((contact, idx) => {
                      const isSelected = selectedIds.has(contact.nama_stasiun);
                      const hasWa = Boolean(
                        contact.operator_wa &&
                        contact.operator_wa.trim().length >= 6
                      );

                      return (
                        <TableRow
                          key={contact.id || `${contact.nama_stasiun}-${idx}`}
                          data-state={isSelected ? "selected" : undefined}
                          onClick={() =>
                            hasWa && toggleContact(contact.nama_stasiun)
                          }
                          className={cn(
                            hasWa
                              ? "cursor-pointer"
                              : "opacity-60 cursor-not-allowed"
                          )}
                        >
                          <TableCell
                            className="pl-6"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Checkbox
                              aria-label={`Pilih kontak ${contact.nama_stasiun}`}
                              disabled={!hasWa}
                              checked={isSelected}
                              onCheckedChange={() =>
                                toggleContact(contact.nama_stasiun)
                              }
                            />
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {contact.nama_stasiun}
                          </TableCell>
                          <TableCell>
                            {hasWa ? (
                              <span className="font-mono text-xs font-medium text-slate-800">
                                {contact.operator_wa}
                              </span>
                            ) : (
                              <span className="text-xs text-rose-600">
                                Belum ada nomor WA
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <p className="text-sm text-slate-700">
                              {contact.detail_lokasi ||
                                contact.kabupaten ||
                                "-"}
                            </p>
                            {contact.provinsi && (
                              <p className="text-xs text-slate-500">
                                {contact.provinsi}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              {contact.has_pln && (
                                <Badge
                                  variant="outline"
                                  className="bg-amber-50 text-amber-800 border-amber-200"
                                >
                                  <Zap className="h-3 w-3" aria-hidden="true" />
                                  PLN
                                </Badge>
                              )}
                              {contact.has_orbit && (
                                <Badge
                                  variant="outline"
                                  className="bg-blue-50 text-blue-700 border-blue-200"
                                >
                                  <Wifi className="h-3 w-3" aria-hidden="true" />
                                  Orbit
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center pr-6">
                            {isSelected ? (
                              <StatusBadge status="ACTIVE" label="Terpilih" />
                            ) : hasWa ? (
                              <StatusBadge status="UNINITIALIZED" label="Tersedia" />
                            ) : (
                              <StatusBadge status="FAILED" label="Dilewati" />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="p-0">
                        <EmptyState
                          icon={Users}
                          title="Kontak stasiun tidak ditemukan"
                          description="Sesuaikan pencarian atau filter di atas."
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {!loadingContacts && (
              <TablePagination
                currentPage={contactPagination.currentPage}
                totalPages={contactPagination.totalPages}
                totalItems={contactPagination.totalItems}
                pageSize={contactPagination.pageSize}
                onPageChange={contactPagination.setPage}
                onPageSizeChange={contactPagination.setPageSize}
                itemLabel="kontak"
              />
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(1)}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Kembali ke Pesan
                </Button>
                <span className="text-sm text-slate-600">
                  <strong className="text-slate-900 tabular-nums">
                    {validSelectedRecipients.length}
                  </strong>{" "}
                  stasiun siap dikirim
                </span>
              </div>

              <Button
                onClick={() => setCurrentStep(3)}
                disabled={validSelectedRecipients.length === 0}
              >
                Lanjut ke Konfirmasi
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: KONFIRMASI & KIRIM */}
      {currentStep === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <Card>
              <CardHeader className="border-b border-slate-100">
                <CardTitle>Konfirmasi WA Blast</CardTitle>
                <CardDescription>
                  Periksa rincian penerima dan kecepatan jeda pengiriman sebelum mengirim.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <StatCard
                    title="Total Penerima"
                    value={`${validSelectedRecipients.length} Stasiun`}
                    icon={Users}
                  />
                  <StatCard
                    title="Jeda Antar Pesan"
                    value={`${(delayMs / 1000).toFixed(1)} Detik`}
                    icon={Clock}
                  />
                  <StatCard
                    title="Estimasi Waktu"
                    value={`~${Math.ceil(
                      (validSelectedRecipients.length * delayMs) / 1000
                    )} Detik`}
                    icon={Send}
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label>Kecepatan Pengiriman (Rate Limit)</Label>
                    <span className="font-mono text-xs text-slate-600">
                      {(delayMs / 1000).toFixed(1)}s / stasiun
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: "Cepat (1.0s)", value: 1000 },
                      { label: "Optimal (1.2s)", value: 1200 },
                      { label: "Aman (2.0s)", value: 2000 },
                      { label: "Sangat Aman (3.0s)", value: 3000 },
                    ].map((item) => (
                      <Button
                        key={item.value}
                        type="button"
                        variant={delayMs === item.value ? "default" : "outline"}
                        size="sm"
                        onClick={() => setDelayMs(item.value)}
                        disabled={isSending}
                      >
                        {item.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Isi Pesan</Label>
                  <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                    {message}
                  </div>
                </div>

                {isSending && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-blue-800">
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Mengirim broadcast...
                      </span>
                      <span className="tabular-nums">{sendProgress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-blue-200 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${Math.max(sendProgress, 10)}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-600">
                      Jangan tutup halaman ini hingga pengiriman selesai.
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCurrentStep(2)}
                    disabled={isSending}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Ubah Kontak
                  </Button>

                  <Button
                    type="button"
                    onClick={() => setShowConfirmModal(true)}
                    disabled={isSending || validSelectedRecipients.length === 0}
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    {isSending ? "Mengirim..." : "Kirim Pesan Sekarang"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between">
                <CardTitle className="text-base">
                  Daftar Penerima ({validSelectedRecipients.length})
                </CardTitle>
                <Badge variant="secondary">Stasiun</Badge>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {validSelectedRecipients.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-700 tabular-nums">
                          {i + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {c.nama_stasiun}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            {c.operator_wa}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs text-slate-500 truncate max-w-[120px]">
                        {c.kabupaten || c.detail_lokasi || "-"}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {sendingLogs.length > 0 && (
              <Card className="overflow-hidden bg-slate-900 border-slate-800 text-white">
                <CardHeader className="border-b border-slate-800 py-3 px-4 flex flex-row items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <RefreshCw
                      className={cn(
                        "h-3.5 w-3.5",
                        isSending && "animate-spin text-blue-400"
                      )}
                      aria-hidden="true"
                    />
                    Log Aktivitas
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {sendingLogs.length} events
                  </span>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="max-h-44 overflow-y-auto space-y-1.5 font-mono text-xs">
                    {sendingLogs.map((log, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="text-slate-500 shrink-0">
                          [{log.time}]
                        </span>
                        <span
                          className={cn(
                            log.type === "success" && "text-emerald-400",
                            log.type === "error" && "text-rose-400",
                            log.type === "info" && "text-slate-300"
                          )}
                        >
                          {log.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Modal Konfirmasi */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Kirim WhatsApp Broadcast?</DialogTitle>
            <DialogDescription>
              Pesan akan dikirim ke {validSelectedRecipients.length} nomor WhatsApp operator stasiun.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Penerima</span>
              <span className="font-semibold text-slate-900">
                {validSelectedRecipients.length} Stasiun
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Jeda Pengiriman</span>
              <span className="font-semibold text-slate-900">
                {(delayMs / 1000).toFixed(1)} Detik / Pesan
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estimasi Durasi</span>
              <span className="font-semibold text-slate-900">
                ~{Math.ceil((validSelectedRecipients.length * delayMs) / 1000)}{" "}
                Detik
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle
              className="h-4 w-4 text-amber-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>
              Pastikan layanan WhatsApp Gateway (WAHA) berstatus aktif sebelum mengirim.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfirmModal(false)}
            >
              Batal
            </Button>
            <Button type="button" onClick={startBlast}>
              Mulai Kirim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Laporan Hasil */}
      <Dialog open={showFinishedModal} onOpenChange={setShowFinishedModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2
                className="h-5 w-5 text-emerald-600"
                aria-hidden="true"
              />
              Pengiriman Broadcast Selesai
            </DialogTitle>
            <DialogDescription>
              Ringkasan hasil pengiriman pesan ke operator stasiun.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
              <p className="text-xs text-slate-500">Total</p>
              <p className="text-xl font-bold text-slate-900 tabular-nums">
                {sendResults.length}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-center">
              <p className="text-xs text-emerald-700">Berhasil</p>
              <p className="text-xl font-bold text-emerald-800 tabular-nums">
                {sendResults.filter((r) => r.success).length}
              </p>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-center">
              <p className="text-xs text-rose-700">Gagal</p>
              <p className="text-xl font-bold text-rose-800 tabular-nums">
                {sendResults.filter((r) => !r.success).length}
              </p>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
            {sendResults.map((res, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">
                    {res.nama_stasiun}
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    {res.operator_wa}
                  </p>
                </div>
                <StatusBadge
                  status={res.success ? "SUCCESS" : "FAILED"}
                  label={res.success ? "Terkirim" : "Gagal"}
                />
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setShowFinishedModal(false);
                setCurrentStep(1);
              }}
              className="w-full"
            >
              Tutup &amp; Buat Broadcast Baru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
