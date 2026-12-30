import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";

export interface RecurringDueItem {
  id: number;
  name: string;
  sku: string | null;
  dueLabel: string;
}

/** Internet CCTV summary: filled vs due this month + nearest due machines. */
export function RecurringDueCard({ filled, due, items }: { filled: number; due: number; items: RecurringDueItem[] }) {
  return (
    <section className="glass flex flex-col gap-3 rounded-3xl p-5">
      <div>
        <h2 className="text-lg font-semibold">Internet CCTV</h2>
        <p className="text-xs text-[#94a3c8]">Kuota mesin HD, PSA, dan lainnya</p>
      </div>
      <div className="flex gap-2 text-xs">
        <StatusBadge status="SUCCESS" label={`${filled} terisi`} showDot={false} />
        <StatusBadge status="PENDING" label={`${due} belum diisi`} showDot={false} />
      </div>
      <ul className="flex flex-col gap-2">
        {items.length === 0 && <li className="text-sm text-[#94a3c8]">Semua target bulan ini sudah terisi.</li>}
        {items.map((it) => (
          <li key={it.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[#24305a] bg-[rgba(7,11,26,.55)] px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm">{it.name}</p>
              <p className="truncate text-xs text-[#94a3c8]">
                {it.sku ? `${it.sku} · ` : ""}
                {it.dueLabel}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <Link href="/recurring" className="mt-auto text-[13px] text-[#67e8f9] hover:text-[#a5f3fc]">Buka jadwal isi ulang →</Link>
    </section>
  );
}
