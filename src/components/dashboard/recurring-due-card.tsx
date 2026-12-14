import Link from "next/link";

export interface RecurringDueItem {
  id: number;
  name: string;
  sku: string | null;
  dueLabel: string;
}

/** Paket Data Berkala summary: filled vs due this month + nearest due machines. */
export function RecurringDueCard({ filled, due, items }: { filled: number; due: number; items: RecurringDueItem[] }) {
  return (
    <section className="glass flex flex-col gap-3 rounded-3xl p-5">
      <div>
        <h2 className="text-lg font-semibold">Paket Data Berkala</h2>
        <p className="text-xs text-[#94a3c8]">Isi ulang paket data mesin non-ONLIMO</p>
      </div>
      <div className="flex gap-2 text-xs">
        <span className="rounded-lg bg-[rgba(34,211,238,.15)] px-2.5 py-1 text-[#67e8f9]">{filled} terisi</span>
        <span className="rounded-lg bg-[rgba(167,139,250,.18)] px-2.5 py-1 text-[#c4b5fd]">{due} belum diisi</span>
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
