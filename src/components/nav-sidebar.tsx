"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Database,
  Zap,
  Tag,
  CreditCard,
  Wallet,
  Receipt,
  Send,
  History,
  Users,
  LogOut,
  X,
  CalendarClock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface NavSidebarProps {
  username: string;
  role: string;
  onClose?: () => void;
}

interface MenuItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface MenuGroup {
  label: string;
  items: MenuItem[];
}

export function NavSidebar({ username, role, onClose }: NavSidebarProps) {
  const pathname = usePathname();

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  };

  const groups: MenuGroup[] = [
    {
      label: "Operasional",
      items: [
        { name: "Dashboard", href: "/", icon: LayoutDashboard },
        { name: "Manajemen Aset", href: "/assets", icon: Database },
        { name: "Layanan Berkala", href: "/recurring", icon: CalendarClock },
        { name: "Validasi ID PLN", href: "/check-pln", icon: Zap },
      ],
    },
    {
      label: "Transaksi",
      items: [
        { name: "Topup Merchant", href: "/topup", icon: Wallet },
        { name: "Daftar Harga", href: "/price-list", icon: Tag },
        { name: "Riwayat Transaksi", href: "/history", icon: History },
      ],
    },
    {
      label: "Keuangan & Struk",
      items: [
        { name: "Keuangan", href: "/finance", icon: CreditCard },
        { name: "Struk Transaksi", href: "/struk", icon: Receipt },
      ],
    },
    {
      label: "Komunikasi & Admin",
      items: [
        { name: "WA Blast", href: "/wa-blast", icon: Send },
        ...(role === "admin"
          ? [{ name: "User Management", href: "/users", icon: Users }]
          : []),
      ],
    },
  ];

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-900 text-slate-100 no-print">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5 shrink-0">
        <Link href="/" onClick={onClose} className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white"
            aria-hidden="true"
          >
            <Zap className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-white">
              ONLIMO
            </span>
            <span className="block text-[11px] font-medium text-slate-400">
              PPOB &amp; Operasional
            </span>
          </div>
        </Link>

        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Tutup menu navigasi"
            className="text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav
        aria-label="Navigasi utama"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5 no-scrollbar"
      >
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = isRouteActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-white" : "text-slate-400"
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="border-t border-slate-800 p-3 shrink-0 space-y-2">
        <div className="flex items-center gap-3 rounded-lg bg-slate-800/60 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white uppercase">
            {username.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {username}
            </p>
            <p className="truncate text-xs capitalize text-slate-400">{role}</p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          className="w-full justify-start gap-2.5 h-9 px-3 text-sm font-medium text-slate-400 hover:bg-rose-950/60 hover:text-rose-300"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Keluar</span>
        </Button>
      </div>
    </div>
  );
}
