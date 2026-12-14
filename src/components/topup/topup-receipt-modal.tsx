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
  Check,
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

interface TopupReceiptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: {
    reference: string;
    category?: string;
    product_name?: string;
    product_snapshot?: any;
    customer_target: string;
    final_price: number;
    status: string;
    supplier_message?: string | null;
    serial_number?: string | null;
    token?: string | null;
    submitted_at?: string | Date;
    completed_at?: string | Date | null;
    operator_username?: string;
    raw_response?: any;
  } | null;
}

export function TopupReceiptModal({
  open,
  onOpenChange,
  transaction,
}: TopupReceiptModalProps) {
  const { toast } = useToast();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  if (!transaction) return null;

  const rawStatus = (transaction.status || "").toLowerCase();
  const status: "success" | "pending" | "failed" =
    rawStatus === "success" || rawStatus === "sukses"
      ? "success"
      : rawStatus === "pending" || rawStatus === "submitted"
      ? "pending"
      : "failed";

  const category = transaction.category || "TOPUP";

  const productName =
    transaction.product_name ||
    (typeof transaction.product_snapshot === "string"
      ? JSON.parse(transaction.product_snapshot).name
      : transaction.product_snapshot?.name) ||
    category;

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
      link.download = `Struk-${transaction.reference || "topup"}.png`;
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
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
    toast({
      title: "Berhasil Disalin",
      description: "Informasi struk disalin ke clipboard.",
      variant: "success",
    });
  };

  const title =
    status === "success"
      ? "Transaksi Berhasil"
      : status === "pending"
      ? "Sedang Diproses"
      : "Transaksi Gagal";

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
                <DialogDescription className="text-xs text-current/80 mt-0.5 truncate">
                  {productName}
                </DialogDescription>
              </div>
            </div>

            {category === "PLN_TOKEN" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center space-y-2">
                <span className="text-xs font-medium text-slate-500">
                  Token Listrik Prabayar (PLN)
                </span>
                {(() => {
                  let tokenCode =
                    transaction.token || transaction.serial_number || "-";
                  if (status === "success" && tokenCode && tokenCode.includes("/")) {
                    tokenCode = tokenCode.split("/")[0].trim();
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
                        {tokenCode.match(/.{1,4}/g)?.join(" ") || tokenCode}
                      </span>
                      <Copy
                        className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600"
                        aria-hidden="true"
                      />
                    </button>
                  ) : status === "pending" ? (
                    <div className="flex items-center justify-center gap-2 py-2 text-amber-700 text-sm font-medium">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Sedang diproses supplier</span>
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
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Layanan</span>
                <span className="font-medium text-slate-900">{category}</span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Produk</span>
                <span className="font-medium text-slate-900 text-right max-w-[220px] truncate">
                  {productName}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Nomor / ID Tujuan</span>
                <span className="font-mono font-medium text-slate-900">
                  {transaction.customer_target}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">No. Referensi</span>
                <span className="font-mono text-xs text-slate-600">
                  {transaction.reference}
                </span>
              </div>
              {category !== "PLN_TOKEN" && transaction.serial_number && (
                <div className="flex justify-between py-2.5 gap-4">
                  <span className="text-slate-500">Serial Number (SN)</span>
                  <span className="font-mono text-xs font-medium text-slate-900">
                    {transaction.serial_number}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Total Pembayaran</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  Rp{" "}
                  {Number(transaction.final_price || 0).toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Waktu Transaksi</span>
                <span className="text-xs text-slate-600 tabular-nums">
                  {transaction.submitted_at
                    ? new Date(transaction.submitted_at).toLocaleString(
                        "id-ID",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )
                    : new Date().toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between py-2.5 gap-4">
                <span className="text-slate-500">Keterangan</span>
                <span className="text-right text-xs text-slate-600">
                  {transaction.supplier_message ||
                    (status === "success"
                      ? "Transaksi berhasil diproses"
                      : "Menunggu konfirmasi supplier")}
                </span>
              </div>
            </div>
          </div>

          {transaction.raw_response && (
            <div className="px-6 pb-4">
              <button
                type="button"
                onClick={() => setShowDebug(!showDebug)}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                  Supplier Debug Response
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
                    {typeof transaction.raw_response === "string"
                      ? transaction.raw_response
                      : JSON.stringify(transaction.raw_response, null, 2)}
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
                  const text = `STRUK TOPUP ONLIMO\nLayanan: ${category}\nProduk: ${productName}\nNomor Tujuan: ${transaction.customer_target}\nToken/SN: ${
                    transaction.token || transaction.serial_number || "-"
                  }\nRef ID: ${transaction.reference}\nTotal: Rp ${Number(
                    transaction.final_price
                  ).toLocaleString("id-ID")}\n\nWaktu: ${new Date().toLocaleString(
                    "id-ID"
                  )}`;
                  copyToClipboard(text);
                }}
              >
                {copiedText ? (
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copiedText ? "Tersalin" : "Copy Teks"}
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
