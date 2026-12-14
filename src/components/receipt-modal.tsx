"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Copy,
  Loader2,
  Info,
  Bug,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertTriangle,
  Image as ImageIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { toPng } from "html-to-image";

interface ReceiptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: "PLN" | "ORBIT" | "RECURRING";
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
}

export function ReceiptModal({
  open,
  onOpenChange,
  type,
  status,
  title,
  message,
  sn,
  ref_id,
  price,
  raw_response,
  station_name,
  customer_no,
  created_at,
  group_name,
  product_name,
  sku,
}: ReceiptModalProps) {
  const { toast } = useToast();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [showDebug, setShowDebug] = useState(false);

  const getModalTheme = () => {
    switch (status) {
      case "success":
        return {
          bannerBg: "bg-emerald-50 border-emerald-200 text-emerald-900",
          icon: <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />,
        };
      case "pending":
        return {
          bannerBg: "bg-amber-50 border-amber-200 text-amber-900",
          icon: <Clock className="h-6 w-6 text-amber-600" aria-hidden="true" />,
        };
      case "failed":
        return {
          bannerBg: "bg-rose-50 border-rose-200 text-rose-900",
          icon: <XCircle className="h-6 w-6 text-rose-600" aria-hidden="true" />,
        };
      default:
        return {
          bannerBg: "bg-slate-50 border-slate-200 text-slate-900",
          icon: <Info className="h-6 w-6 text-slate-600" aria-hidden="true" />,
        };
    }
  };

  const theme = getModalTheme();

  const downloadReceipt = async () => {
    if (receiptRef.current === null) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        backgroundColor: "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `Struk-${ref_id || "transaksi"}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      toast({
        title: "Gagal Mengunduh Struk",
        description: "Tidak dapat membuat file gambar struk.",
        variant: "error",
      });
    } finally {
      setDownloading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Berhasil Disalin",
      description: "Data struk disalin ke clipboard.",
      variant: "success",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <div id="receipt-container" ref={receiptRef} className="theme-light bg-white p-6 space-y-5">
            <div
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4",
                theme.bannerBg
              )}
            >
              {theme.icon}
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-current">
                  {title}
                </DialogTitle>
                <DialogDescription className="text-xs text-current/80 mt-0.5">
                  {type === "RECURRING"
                    ? station_name || "Layanan Berkala (Non-Onlimo)"
                    : station_name || "Unit Stasiun ONLIMO"}
                </DialogDescription>
              </div>
            </div>

            {type === "PLN" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center space-y-2">
                <span className="text-xs font-medium text-slate-500">
                  Token Listrik Prabayar
                </span>
                {(() => {
                  let tokenCode = sn || "-";
                  if (status === "success" && sn && sn.includes("/")) {
                    tokenCode = sn.split("/")[0].trim();
                  }

                  return status === "success" ? (
                    <button
                      type="button"
                      onClick={() =>
                        tokenCode !== "-" && copyToClipboard(tokenCode)
                      }
                      className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 hover:border-blue-400"
                    >
                      <span className="font-mono text-xl font-bold tracking-wider text-slate-900 break-all">
                        {tokenCode}
                      </span>
                      <Copy
                        className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600"
                        aria-hidden="true"
                      />
                    </button>
                  ) : status === "pending" ? (
                    <div className="flex items-center justify-center gap-2 py-2 text-amber-700 text-sm font-medium">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Sedang diproses</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 py-2 text-rose-700 text-sm font-medium">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <span>Gagal mendapatkan token</span>
                    </div>
                  );
                })()}
              </div>
            )}

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 text-sm">
              {(() => {
                if (type === "PLN" && status === "success" && sn && sn.includes("/")) {
                  const parts = sn.split("/");
                  const customerName = parts[1]?.trim();
                  let segmentPower = parts[2]?.trim();
                  if (segmentPower && segmentPower.includes("/")) {
                    segmentPower = segmentPower.replace(/\//g, " / ");
                  }
                  const kwh = parts[3]?.trim();

                  return (
                    <>
                      {customerName && (
                        <div className="flex justify-between py-2.5 gap-4">
                          <span className="text-slate-500">Nama Pelanggan</span>
                          <span className="font-medium text-slate-900 text-right">
                            {customerName}
                          </span>
                        </div>
                      )}
                      {segmentPower && (
                        <div className="flex justify-between py-2.5 gap-4">
                          <span className="text-slate-500">Tarif / Daya</span>
                          <span className="font-medium text-slate-900">
                            {segmentPower}
                          </span>
                        </div>
                      )}
                      {kwh && (
                        <div className="flex justify-between py-2.5 gap-4">
                          <span className="text-slate-500">Jumlah kWh</span>
                          <span className="font-medium text-slate-900 tabular-nums">
                            {kwh}
                          </span>
                        </div>
                      )}
                    </>
                  );
                }
                return null;
              })()}

              {type === "RECURRING" && group_name && (
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Grup / Proyek</span>
                  <span className="font-medium text-slate-900 text-right">
                    {group_name}
                  </span>
                </div>
              )}
              {type === "RECURRING" && (product_name || sku) && (
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Paket / Produk</span>
                  <span className="font-medium text-slate-900 text-right">
                    {product_name || sku}
                    {product_name && sku && (
                      <span className="ml-1.5 font-mono text-xs text-slate-500">
                        ({sku})
                      </span>
                    )}
                  </span>
                </div>
              )}

              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">
                  {type === "RECURRING" ? "Nomor Tujuan" : "ID Pelanggan"}
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {customer_no || "-"}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Ref ID</span>
                <span className="font-mono text-xs text-slate-600">
                  {ref_id || "-"}
                </span>
              </div>
              {(type === "ORBIT" || type === "RECURRING") && sn && (
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Serial Number</span>
                  <span className="font-mono text-xs font-medium text-slate-900 text-right break-all">
                    {sn}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Harga Provider</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  Rp {price?.toLocaleString("id-ID") || "0"}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Waktu Transaksi</span>
                <span className="text-xs text-slate-600 tabular-nums">
                  {created_at
                    ? new Date(created_at).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : new Date().toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Status Pesan</span>
                <span className="text-right text-xs text-slate-600">
                  {message}
                </span>
              </div>
            </div>
          </div>

          {Boolean(raw_response) && (
            <div className="px-6 pb-4">
              <button
                type="button"
                onClick={() => setShowDebug(!showDebug)}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                  Inquiry Debug Response
                </span>
                {showDebug ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {showDebug && (
                <div className="mt-2 rounded-lg bg-slate-900 p-3 overflow-x-auto">
                  <pre className="text-xs text-emerald-400 font-mono whitespace-pre">
                    {typeof raw_response === "string"
                      ? raw_response
                      : JSON.stringify(raw_response, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-4 flex-wrap">
          {status === "success" && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  const text =
                    type === "RECURRING"
                      ? `STRUK LAYANAN BERKALA\nLokasi: ${station_name || "-"}${
                          group_name ? `\nGrup: ${group_name}` : ""
                        }${
                          product_name || sku
                            ? `\nPaket: ${product_name || sku}`
                            : ""
                        }\nNomor Tujuan: ${customer_no || "-"}\nSN: ${
                          sn || "-"
                        }\nRef ID: ${ref_id || "-"}\nHarga: Rp ${
                          price?.toLocaleString("id-ID") || "0"
                        }\n\nWaktu: ${(created_at
                          ? new Date(created_at)
                          : new Date()
                        ).toLocaleString("id-ID")}`
                      : `STRUK ${type}\nStasiun: ${station_name}\nID Pelanggan: ${customer_no}\nToken/SN: ${sn}\nRef ID: ${ref_id}\n\nWaktu: ${new Date().toLocaleString(
                          "id-ID"
                        )}`;
                  copyToClipboard(text);
                }}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy Teks
              </Button>
              <Button onClick={downloadReceipt} disabled={downloading}>
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                )}
                Unduh Struk
              </Button>
            </>
          )}

          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
