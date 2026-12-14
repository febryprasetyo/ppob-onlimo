"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * React 19 ESLint-clean client pagination hook.
 * Safely clamps currentPage during render without synchronous setState in useEffect.
 */
export function usePagination<T>(items: T[], defaultPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);

  const paginatedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const setPageSize = (nextSize: number) => {
    setPageSizeState(nextSize);
    setPage(1);
  };

  return {
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    startIndex,
    endIndex,
    paginatedItems,
    setPage,
    setPageSize,
  };
}

export interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  compact?: boolean;
  className?: string;
}

function getPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | "ellipsis")[] = [1];

  if (current > 3) {
    pages.push("ellipsis");
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (current < total - 2) {
    pages.push("ellipsis");
  }

  pages.push(total);
  return pages;
}

export function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  itemLabel = "data",
  compact = false,
  className,
}: TablePaginationProps) {
  if (totalItems <= 0) {
    return null;
  }

  const safeTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), safeTotalPages);
  const startItem = (safeCurrentPage - 1) * pageSize + 1;
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems);
  const pages = getPageNumbers(safeCurrentPage, safeTotalPages);

  return (
    <div
      className={cn(
        "no-print flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 sm:px-6 py-3 text-xs text-slate-600",
        compact && "px-4 py-2.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
        <span className="tabular-nums">
          Menampilkan{" "}
          <strong className="font-semibold text-slate-900">
            {startItem}–{endItem}
          </strong>{" "}
          dari{" "}
          <strong className="font-semibold text-slate-900">{totalItems}</strong>{" "}
          {itemLabel}
        </span>

        {onPageSizeChange && (
          <select
            aria-label="Jumlah baris per halaman"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 cursor-pointer focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / hal
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          aria-label="Halaman pertama"
          disabled={safeCurrentPage <= 1}
          onClick={() => onPageChange(1)}
        >
          <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          aria-label="Halaman sebelumnya"
          disabled={safeCurrentPage <= 1}
          onClick={() => onPageChange(Math.max(1, safeCurrentPage - 1))}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>

        <div className="hidden sm:flex items-center gap-1">
          {pages.map((p, idx) =>
            p === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-1.5 text-slate-400 select-none"
                aria-hidden="true"
              >
                ...
              </span>
            ) : (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={p === safeCurrentPage ? "default" : "outline"}
                aria-label={`Halaman ${p}`}
                aria-current={p === safeCurrentPage ? "page" : undefined}
                onClick={() => onPageChange(p)}
                className="min-w-8 px-2 tabular-nums"
              >
                {p}
              </Button>
            )
          )}
        </div>

        <span className="sm:hidden px-2 font-medium text-slate-900 tabular-nums">
          Hal {safeCurrentPage} / {safeTotalPages}
        </span>

        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          aria-label="Halaman berikutnya"
          disabled={safeCurrentPage >= safeTotalPages}
          onClick={() =>
            onPageChange(Math.min(safeTotalPages, safeCurrentPage + 1))
          }
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          aria-label="Halaman terakhir"
          disabled={safeCurrentPage >= safeTotalPages}
          onClick={() => onPageChange(safeTotalPages)}
        >
          <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
