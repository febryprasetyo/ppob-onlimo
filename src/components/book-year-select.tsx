"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

interface BookYearSelectProps {
  id: string;
  year: number;
  years: number[];
  onChange: (year: number) => void;
}

export function BookYearSelect({ id, year, years, onChange }: BookYearSelectProps) {
  const options = years.includes(year) ? years : [year, ...years].sort((a, b) => b - a);
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-slate-700">
      Tahun Buku
      <select
        id={id}
        className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        value={year}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {options.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Same select, for server-rendered pages that read the year from ?year=. */
export function BookYearUrlSelect({ year, years }: { year: number; years: number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <BookYearSelect
      id="book-year"
      year={year}
      years={years}
      onChange={(next) => {
        const params = new URLSearchParams(searchParams);
        params.set("year", String(next));
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }}
    />
  );
}
