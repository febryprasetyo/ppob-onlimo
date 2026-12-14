import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-slate-400 selection:bg-primary selection:text-primary-foreground border-slate-200 h-10 w-full min-w-0 rounded-xl border bg-[rgba(7,11,26,.6)] px-3.5 py-2 text-sm text-slate-900 shadow-2xs transition-colors duration-150 outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
        "focus-visible:border-[#22d3ee] focus-visible:ring-4 focus-visible:ring-[rgba(34,211,238,.14)]",
        "aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
