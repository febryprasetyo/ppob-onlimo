import * as React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StatTone = "default" | "primary" | "success" | "warning" | "danger";

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
  className?: string;
}

const TONE_STYLES: Record<
  StatTone,
  {
    card: string;
    title: string;
    value: string;
    subtitle: string;
    iconBox: string;
  }
> = {
  default: {
    card: "bg-white border-slate-200",
    title: "text-slate-600",
    value: "text-slate-900",
    subtitle: "text-slate-500",
    iconBox: "bg-slate-100 text-slate-600",
  },
  primary: {
    card: "border-[#2a3870] bg-[linear-gradient(135deg,rgba(34,211,238,.2),rgba(139,92,246,.2))] text-[#e6eaf5]",
    title: "text-[#a5f3fc]",
    value: "text-[#e6eaf5]",
    subtitle: "text-[#b8c2de]",
    iconBox: "bg-aurora-gradient text-[#070b1a]",
  },
  success: {
    card: "bg-white border-slate-200",
    title: "text-slate-600",
    value: "text-emerald-700",
    subtitle: "text-slate-500",
    iconBox: "bg-emerald-50 text-emerald-700",
  },
  warning: {
    card: "bg-white border-slate-200",
    title: "text-slate-600",
    value: "text-amber-700",
    subtitle: "text-slate-500",
    iconBox: "bg-amber-50 text-amber-700",
  },
  danger: {
    card: "bg-white border-slate-200",
    title: "text-slate-600",
    value: "text-rose-700",
    subtitle: "text-slate-500",
    iconBox: "bg-rose-50 text-rose-700",
  },
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "default",
  className,
}: StatCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div
      className={cn(
        "rounded-3xl border p-5 backdrop-blur-xl shadow-xs transition-colors duration-150",
        styles.card,
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className={cn("text-xs font-medium", styles.title)}>{title}</p>
          <div
            className={cn(
              "text-2xl font-bold tracking-tight tabular-nums",
              styles.value
            )}
          >
            {value}
          </div>
        </div>
        {Icon && (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              styles.iconBox
            )}
            aria-hidden="true"
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
      {subtitle && (
        <p className={cn("mt-2 text-xs", styles.subtitle)}>{subtitle}</p>
      )}
    </div>
  );
}
