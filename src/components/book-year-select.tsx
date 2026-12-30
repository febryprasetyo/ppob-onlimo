"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SelectField } from "@/components/ui/select-field";

interface BookYearSelectProps {
  id: string;
  year: number;
  years: number[];
  onChange: (year: number) => void;
}

export function BookYearSelect({ id, year, years, onChange }: BookYearSelectProps) {
  const options = years.includes(year) ? years : [year, ...years].sort((a, b) => b - a);
  return (
    <label htmlFor={id} className="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-slate-700">
      Tahun Buku
      <SelectField
        id={id}
        className="w-28 tabular-nums"
        value={String(year)}
        onValueChange={(value) => onChange(Number(value))}
        options={options.map((y) => ({ value: String(y), label: String(y) }))}
      />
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
