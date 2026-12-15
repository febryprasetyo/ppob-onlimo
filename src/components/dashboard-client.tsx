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
import { ROUTE_TITLES } from "@/components/layout/nav-config";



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
      ? "Dashboard"
      : ROUTE_TITLES.find(
          (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
        )?.title || "PPOB ONLIMO";

  return (
    <ToastProvider>
      <div className="flex min-h-screen print:block print:min-h-0 print:bg-white">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-[252px] h-[calc(100vh-40px)] sticky top-5 ml-5 my-5 shrink-0 print:hidden">
          <NavSidebar username={session.username} role={session.role} />
        </aside>

        {/* Mobile Sidebar Overlay */}
        <div
          className={cn(
            "fixed inset-0 bg-[#070b1a]/70 backdrop-blur-[2px] z-50 lg:hidden transition-opacity duration-200 print:hidden",
            isSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
          onClick={() => setIsSidebarOpen(false)}
        />

        {/* Mobile Sidebar Drawer */}
        <aside
          className={cn(
            "fixed inset-y-3 left-3 w-72 bg-[#0b1124] rounded-3xl z-50 lg:hidden transition-transform duration-200 ease-out shadow-xl print:hidden",
            isSidebarOpen ? "translate-x-0" : "-translate-x-[110%]"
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
          <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-[#24305a]/60 bg-[#070b1a]/70 backdrop-blur-xl px-4 lg:px-8 no-print">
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
                <span className="font-medium text-[#94a3c8]">ONLIMO</span>
                <span className="text-[#2e3b6b]">/</span>
                <span className="truncate font-semibold text-slate-900">
                  {currentSectionTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <CommandSearch role={session.role} />
              <NotificationBell />

              <div className="hidden md:block h-6 w-px bg-[#24305a] mx-1" />

              <div className="hidden md:flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1b2547] text-xs font-semibold text-[#c4b5fd] uppercase">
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
