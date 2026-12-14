import Link from "next/link";

interface Props {
  plnDone: number;
  orbitDone: number;
  total: number;
}

function Bar({ label, done, total, color }: { label: string; done: number; total: number; color: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1 text-xs text-[#b8c2de]">
      <span>
        {label} · {done} / {total}
      </span>
      <div className="h-[7px] rounded-full bg-[#1b2547]" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-[7px] rounded-full" style={{ width: `${pct}%`, background: color, boxShadow: `0 0 10px ${color}` }} />
      </div>
    </div>
  );
}

/** Monthly refill progress for the ONLIMO stations (spec §5). */
export function StationProgressCard({ plnDone, orbitDone, total }: Props) {
  const fullyDone = Math.min(plnDone, orbitDone);
  const month = new Date().toLocaleDateString("id-ID", { month: "long" });
  const remaining = total - fullyDone;
  return (
    <section className="glass flex flex-col gap-2.5 rounded-3xl p-5">
      <span className="text-[13px] text-[#94a3c8]">Isi Bulanan Stasiun · {month}</span>
      <span className="font-display text-[28px] font-semibold">
        {fullyDone}
        <span className="text-lg text-[#94a3c8]"> / {total} selesai</span>
      </span>
      <Bar label="PLN" done={plnDone} total={total} color="#22d3ee" />
      <Bar label="Orbit" done={orbitDone} total={total} color="#a78bfa" />
      <Link href="/stations/refill" className="mt-auto text-[13px] text-[#67e8f9] hover:text-[#a5f3fc]">
        {remaining > 0 ? `Isi ${remaining} stasiun tersisa →` : "Lihat semua stasiun →"}
      </Link>
    </section>
  );
}
