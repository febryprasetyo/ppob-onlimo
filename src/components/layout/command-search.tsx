"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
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
  FileText,
  ArrowRight,
  Loader2,
  CalendarClock,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

interface SearchResultItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  href: string;
  status?: string;
}

interface SearchApiResponse {
  success: boolean;
  results?: {
    assets: Array<{ id: string; title: string; subtitle: string; href: string }>;
    transactions: Array<{
      id: string;
      title: string;
      subtitle: string;
      status?: string;
      href: string;
    }>;
    topups: Array<{
      id: string;
      title: string;
      subtitle: string;
      status?: string;
      href: string;
    }>;
    invoices: Array<{
      id: string;
      title: string;
      subtitle: string;
      status?: string;
      href: string;
    }>;
  };
}

const NAV_COMMANDS = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard, keywords: "dashboard home ringkasan saldo" },
  { name: "Data Stasiun", href: "/assets", icon: Database, keywords: "data stasiun aset pln orbit lokasi manajemen" },
  { name: "Isi Bulanan Stasiun", href: "/stations/refill", icon: Zap, keywords: "isi bulanan token pln orbit stasiun topup" },
  { name: "Jadwal Isi Ulang Internet CCTV", href: "/recurring", icon: CalendarClock, keywords: "jadwal isi ulang internet cctv kuota paket data berkala layanan non onlimo telkomsel 5gb mesin hd psa" },
  { name: "Tambah Stasiun / Validasi ID PLN", href: "/assets?tambah=1", icon: Zap, keywords: "cek validasi meter pln inquiry tambah stasiun" },
  { name: "Kasir PPOB · Transaksi Baru", href: "/topup", icon: Wallet, keywords: "kasir transaksi baru topup merchant pulsa paket data emoney kasir" },
  { name: "Daftar Harga (HPP)", href: "/price-list", icon: Tag, keywords: "harga produk digiflazz sku hpp" },
  { name: "Semua Riwayat", href: "/history", icon: History, keywords: "riwayat log history transaksi token" },
  { name: "Deposit & Realisasi", href: "/finance", icon: CreditCard, keywords: "keuangan deposit invoice realisasi" },
  { name: "Cetak Struk", href: "/struk", icon: Receipt, keywords: "struk cetak pdf rekapan bulanan" },
  { name: "Pesan WA Operator", href: "/wa-blast", icon: Send, keywords: "wa blast broadcast pesan operator" },
  { name: "Pengguna", href: "/users", icon: Users, keywords: "user pengguna admin akses", adminOnly: true },
];

export function CommandSearch({ role }: { role: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [remoteResults, setRemoteResults] = React.useState<SearchResultItem[]>([]);
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setRemoteResults([]);
      setSelectedIndex(0);
    }
  }, [open]);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteResults([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setRemoteResults([]);
          return;
        }
        const json: SearchApiResponse = await res.json();
        if (json.success && json.results) {
          const items: SearchResultItem[] = [
            ...json.results.assets.map((a) => ({
              ...a,
              group: "Aset Stasiun",
            })),
            ...json.results.transactions.map((t) => ({
              ...t,
              group: "Transaksi",
            })),
            ...json.results.topups.map((tp) => ({
              ...tp,
              group: "Topup Merchant",
            })),
            ...json.results.invoices.map((inv) => ({
              ...inv,
              group: "Invoice",
            })),
          ];
          setRemoteResults(items);
          setSelectedIndex(0);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setRemoteResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const filteredNavItems = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return NAV_COMMANDS.filter((item) => {
      if (item.adminOnly && role !== "admin") return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    }).map<SearchResultItem>((item) => ({
      id: `nav-${item.href}`,
      group: "Halaman",
      title: item.name,
      subtitle: item.href,
      href: item.href,
    }));
  }, [query, role]);

  const allItems = React.useMemo(
    () => [...remoteResults, ...filteredNavItems],
    [remoteResults, filteredNavItems]
  );

  const navigateTo = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (allItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % allItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + allItems.length) % allItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = allItems[selectedIndex];
      if (target) {
        navigateTo(target.href);
      }
    }
  };

  const groupedItems = React.useMemo(() => {
    const groups: Record<string, Array<SearchResultItem & { flatIndex: number }>> = {};
    allItems.forEach((item, idx) => {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push({ ...item, flatIndex: idx });
    });
    return groups;
  }, [allItems]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden md:flex h-9 w-72 lg:w-80 cursor-pointer items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 px-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="truncate">Cari stasiun, transaksi, invoice...</span>
        </span>
        <kbd className="hidden lg:inline-flex h-full shrink-0 items-center whitespace-nowrap border-l border-slate-200 bg-white/80 px-2.5 font-mono text-[11px] font-medium text-slate-500">
          Ctrl K
        </kbd>
      </button>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka pencarian global"
        className="flex md:hidden h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-xl p-0 gap-0 overflow-hidden"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Pencarian Global PPOB ONLIMO</DialogTitle>
          </DialogHeader>

          <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
            <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Ketik nama stasiun, nomor meter, Ref ID, invoice, atau menu..."
              className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 shrink-0" aria-hidden="true" />
            )}
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
              ESC
            </kbd>
          </div>

          <div className="max-h-[380px] overflow-y-auto p-2 space-y-3">
            {allItems.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {loading
                  ? "Mencari data..."
                  : "Tidak ada hasil yang cocok dengan kata kunci."}
              </div>
            ) : (
              Object.entries(groupedItems).map(([groupName, items]) => (
                <div key={groupName} className="space-y-1">
                  <div className="px-2.5 py-1 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    {groupName}
                  </div>
                  {items.map((item) => {
                    const isActive = item.flatIndex === selectedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.href)}
                        onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                          isActive
                            ? "bg-blue-50 text-blue-900"
                            : "text-slate-700 hover:bg-slate-50"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border",
                              isActive
                                ? "border-blue-200 bg-white text-blue-600"
                                : "border-slate-200 bg-slate-50 text-slate-500"
                            )}
                            aria-hidden="true"
                          >
                            {groupName === "Invoice" ? (
                              <FileText className="h-4 w-4" />
                            ) : groupName === "Aset Stasiun" ? (
                              <Database className="h-4 w-4" />
                            ) : (
                              <ArrowRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        {item.status && <StatusBadge status={item.status} />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
