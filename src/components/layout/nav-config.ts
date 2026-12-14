import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  History,
  Zap,
  RadioTower,
  Receipt,
  CalendarClock,
  Wallet,
  Landmark,
  Tag,
  Send,
  Users,
} from "lucide-react";

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Menu structure approved in the redesign spec (§4). */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Ringkasan",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Semua Riwayat", href: "/history", icon: History },
    ],
  },
  {
    label: "Stasiun ONLIMO · 19",
    items: [
      { name: "Isi Bulanan Stasiun", href: "/stations/refill", icon: Zap },
      { name: "Data Stasiun", href: "/assets", icon: RadioTower },
      { name: "Cetak Struk", href: "/struk", icon: Receipt },
    ],
  },
  {
    label: "Paket Data Berkala",
    items: [{ name: "Jadwal Isi Ulang", href: "/recurring", icon: CalendarClock }],
  },
  {
    label: "Kasir PPOB",
    items: [{ name: "Transaksi Baru", href: "/topup", icon: Wallet }],
  },
  {
    label: "Keuangan",
    items: [
      { name: "Deposit & Realisasi", href: "/finance", icon: Landmark },
      { name: "Daftar Harga (HPP)", href: "/price-list", icon: Tag },
    ],
  },
  {
    label: "Admin",
    items: [
      { name: "Pesan WA Operator", href: "/wa-blast", icon: Send },
      { name: "Pengguna", href: "/users", icon: Users, adminOnly: true },
    ],
  },
];

/** Page titles for the top bar, longest prefix first. */
export const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/stations/refill", title: "Isi Bulanan Stasiun" },
  { prefix: "/assets", title: "Data Stasiun" },
  { prefix: "/struk", title: "Cetak Struk" },
  { prefix: "/recurring", title: "Jadwal Isi Ulang Paket Data" },
  { prefix: "/topup", title: "Kasir PPOB" },
  { prefix: "/finance/invoice", title: "Detail Invoice" },
  { prefix: "/finance", title: "Deposit & Realisasi" },
  { prefix: "/price-list", title: "Daftar Harga (HPP)" },
  { prefix: "/wa-blast", title: "Pesan WA Operator" },
  { prefix: "/history", title: "Semua Riwayat" },
  { prefix: "/users", title: "Pengguna" },
];
