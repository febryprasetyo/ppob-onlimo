"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends Required<Pick<ToastInput, "title" | "variant">> {
  id: string;
  description?: string;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode; titleColor: string }
> = {
  success: {
    container: "bg-popover border-emerald-200 shadow-lg",
    icon: <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />,
    titleColor: "text-slate-900",
  },
  error: {
    container: "bg-popover border-rose-300 shadow-lg",
    icon: <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" aria-hidden="true" />,
    titleColor: "text-rose-950",
  },
  warning: {
    container: "bg-popover border-amber-200 shadow-lg",
    icon: <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" aria-hidden="true" />,
    titleColor: "text-amber-950",
  },
  info: {
    container: "bg-popover border-slate-200 shadow-lg",
    icon: <Info className="h-5 w-5 text-blue-600 shrink-0" aria-hidden="true" />,
    titleColor: "text-slate-900",
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismiss = React.useCallback((id: string) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = React.useCallback(
    ({ title, description, variant = "info", durationMs }: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, description, variant }]);

      // Error toasts are persistent until manually dismissed (UI Pro Max rule)
      if (variant !== "error") {
        const delay = durationMs ?? 4200;
        timersRef.current[id] = setTimeout(() => {
          dismiss(id);
        }, delay);
      }
    },
    [dismiss]
  );

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((timer) => clearTimeout(timer));
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none no-print"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          const isError = item.variant === "error";
          return (
            <div
              key={item.id}
              role={isError ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-xl border p-4 transition-all duration-150",
                style.container
              )}
            >
              <div className="mt-0.5">{style.icon}</div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className={cn("text-sm font-semibold leading-snug", style.titleColor)}>
                  {item.title}
                </p>
                {item.description && (
                  <p className="text-xs text-slate-600 leading-relaxed break-words">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Tutup notifikasi"
                className="rounded-md p-1 text-slate-400 hover:bg-black/5 hover:text-slate-700 cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}
