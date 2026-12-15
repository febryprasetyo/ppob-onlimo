"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { NAV_GROUPS } from "@/components/layout/nav-config";

interface NavSidebarProps {
  username: string;
  role: string;
  onClose?: () => void;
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

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.adminOnly || role === "admin"),
  })).filter((g) => g.items.length > 0);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="glass-strong flex h-full w-full flex-col rounded-3xl text-[#e6eaf5] no-print">
      <div className="flex h-16 items-center justify-between px-5 shrink-0">
        <Link href="/" onClick={onClose} aria-label="ONLIMO, ke Dashboard">
          <Logo size={44} />
        </Link>
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Tutup menu navigasi"
            className="lg:hidden"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        )}
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-2 space-y-4 no-scrollbar">
        {groups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[1.2px] text-[#94a3c8]">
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
                    "flex items-center gap-3 rounded-xl border px-3 py-2 text-sm font-medium transition-colors duration-150",
                    active
                      ? "border-[#22d3ee59] bg-[linear-gradient(90deg,rgba(34,211,238,.22),rgba(139,92,246,.12))] text-[#e6eaf5]"
                      : "border-transparent text-[#b8c2de] hover:bg-white/5 hover:text-[#e6eaf5]"
                  )}
                >
                  <Icon
                    className={cn("h-4 w-4 shrink-0", active ? "text-[#22d3ee] drop-shadow-[0_0_6px_#22d3ee]" : "text-[#7c89ad]")}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 shrink-0 space-y-1.5">
        <div className="flex items-center gap-3 rounded-2xl border border-[#24305a] bg-[rgba(7,11,26,.55)] px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1b2547] text-xs font-semibold uppercase text-[#c4b5fd]">
            {username.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{username}</p>
            <p className="truncate text-xs capitalize text-[#94a3c8]">{role}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="w-full justify-start gap-2.5 h-9 px-3 text-sm font-medium text-[#94a3c8] hover:bg-[rgba(248,113,113,.12)] hover:text-[#fca5a5]"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Keluar</span>
        </Button>
      </div>
    </div>
  );
}
