import * as React from "react";
import { cn } from "@/lib/utils";

type KnownStatus =
  | "SUCCESS"
  | "PAID"
  | "ONLINE"
  | "ACTIVE"
  | "PENDING"
  | "SUBMITTED"
  | "UNPAID"
  | "FAILED"
  | "CANCELLED"
  | "OFFLINE"
  | "UNINITIALIZED"
  | "WA_SENT"
  | "WA_PENDING";

const STATUS_CONFIG: Record<
  KnownStatus,
  { classes: string; dot: string; defaultLabel: string; pulse?: boolean }
> = {
  SUCCESS: {
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    defaultLabel: "Berhasil",
  },
  PAID: {
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    defaultLabel: "Lunas",
  },
  ONLINE: {
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    defaultLabel: "Online",
  },
  ACTIVE: {
    classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    defaultLabel: "Aktif",
  },
  PENDING: {
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
    defaultLabel: "Pending",
    pulse: true,
  },
  SUBMITTED: {
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
    defaultLabel: "Diproses",
    pulse: true,
  },
  UNPAID: {
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
    defaultLabel: "Belum Lunas",
  },
  FAILED: {
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
    defaultLabel: "Gagal",
  },
  CANCELLED: {
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
    defaultLabel: "Dibatalkan",
  },
  OFFLINE: {
    classes: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
    defaultLabel: "Offline",
  },
  UNINITIALIZED: {
    classes: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
    defaultLabel: "Belum Ada Trx",
  },
  WA_SENT: {
    classes: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-600",
    defaultLabel: "Terkirim",
  },
  WA_PENDING: {
    classes: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
    defaultLabel: "Belum Kirim",
  },
};

interface StatusBadgeProps {
  status?: string | null;
  label?: string;
  showDot?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  label,
  showDot = true,
  className,
}: StatusBadgeProps) {
  const normalized = (status || "UNINITIALIZED").toUpperCase() as KnownStatus;
  const config = STATUS_CONFIG[normalized] || STATUS_CONFIG.UNINITIALIZED;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        config.classes,
        className
      )}
    >
      {showDot && (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full shrink-0",
            config.dot,
            config.pulse && "animate-pulse"
          )}
          aria-hidden="true"
        />
      )}
      {label ?? config.defaultLabel}
    </span>
  );
}
