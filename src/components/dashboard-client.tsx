"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { NavSidebar } from "@/components/nav-sidebar";
import { CommandSearch } from "@/components/layout/command-search";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ToastProvider } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ROUTE_LABELS: Array<{ prefix: string; title: string }> = [
  { prefix: "/assets", title: "Manajemen Aset" },
  { prefix: "/recurring", title: "Layanan Berkala" },
  { prefix: "/check-pln", title: "Validasi ID PLN" },
  { prefix: "/price-list", title: "Daftar Harga Produk" },
  { prefix: "/finance/invoice", title: "Detail Invoice" },
  { prefix: "/finance", title: "Modul Keuangan" },
  { prefix: "/topup", title: "Topup Merchant" },
  { prefix: "/struk", title: "Struk Transaksi" },
  { prefix: "/wa-blast", title: "WhatsApp Blast" },
  { prefix: "/history", title: "Riwayat Transaksi" },
  { prefix: "/users", title: "User Management" },
];

export function DashboardClient({
  children,
  session,
}: {
  children: React.ReactNode;
  session: { username: string; role: string };
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();

  const currentSectionTitle =
    pathname === "/"
      ? "Dashboard Operasional"
      : ROUTE_LABELS.find(
          (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
        )?.title || "PPOB ONLIMO";

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-[#f8fafc] print:block print:min-h-0 print:bg-white">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 h-screen sticky top-0 border-r border-slate-200 shrink-0 print:hidden">
          <NavSidebar username={session.username} role={session.role} />
        </aside>

        {/* Mobile Sidebar Overlay */}
        <div
          className={cn(
            "fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 lg:hidden transition-opacity duration-200 print:hidden",
            isSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
          onClick={() => setIsSidebarOpen(false)}
        />

        {/* Mobile Sidebar Drawer */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 w-72 bg-slate-900 z-50 lg:hidden transition-transform duration-200 ease-out shadow-xl print:hidden",
            isSidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <NavSidebar
            username={session.username}
            role={session.role}
            onClose={() => setIsSidebarOpen(false)}
          />
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 print:block print:bg-white">
          {/* Topbar */}
          <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 lg:px-8 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Buka menu navigasi"
                className="lg:hidden shrink-0"
                onClick={() => setIsSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>

              <div className="hidden sm:flex items-center gap-2 text-sm min-w-0">
                <span className="font-semibold text-slate-400">ONLIMO</span>
                <span className="text-slate-300">/</span>
                <span className="truncate font-semibold text-slate-900">
                  {currentSectionTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <CommandSearch role={session.role} />
              <NotificationBell />

              <div className="hidden md:block h-6 w-px bg-slate-200 mx-1" />

              <div className="hidden md:flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 uppercase">
                  {session.username.charAt(0)}
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-slate-900 max-w-[110px] truncate">
                    {session.username}
                  </p>
                  <p className="text-[11px] text-slate-500 capitalize">
                    {session.role}
                  </p>
                </div>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 print:p-0 print:m-0 print:bg-white">
            <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-6 print:max-w-none print:h-auto print:m-0 print:p-0">
              {children}
            </div>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
