"use client";

import { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Search, Wallet, Clock } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HistorySummaryCards } from "./history-summary-cards";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";

interface EmoneyHistoryTableProps {
  data: any[];
  initialSearch?: string;
}

export function EmoneyHistoryTable({
  data,
  initialSearch = "",
}: EmoneyHistoryTableProps) {
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [monthFilter, setMonthFilter] = useState("ALL");

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    data.forEach((item) => {
      const date = new Date(item.created_at);
      const monthYear = date.toLocaleString("id-ID", {
        month: "long",
        year: "numeric",
      });
      months.add(monthYear);
    });
    return Array.from(months);
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter((item) => {
      const q = search.toLowerCase();
      const matchesSearch =
        item.customer_no.includes(search) ||
        item.brand.toLowerCase().includes(q) ||
        item.product_name.toLowerCase().includes(q) ||
        item.ref_id.toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === "ALL" || item.status === statusFilter;

      const itemMonth = new Date(item.created_at).toLocaleString("id-ID", {
        month: "long",
        year: "numeric",
      });
      const matchesMonth =
        monthFilter === "ALL" || itemMonth === monthFilter;

      return matchesSearch && matchesStatus && matchesMonth;
    });
  }, [data, search, statusFilter, monthFilter]);

  const stats = useMemo(() => {
    return {
      total: filteredData.length,
      success: filteredData.filter((h) => h.status === "SUCCESS").length,
      pending: filteredData.filter((h) => h.status === "PENDING").length,
      failed: filteredData.filter((h) => h.status === "FAILED").length,
    };
  }, [filteredData]);

  const pagination = usePagination(filteredData, 10);

  return (
    <div>
      <div className="p-5 space-y-5 border-b border-slate-100">
        <HistorySummaryCards stats={stats} />

        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Cari nomor HP, provider, atau Ref ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                pagination.setPage(1);
              }}
              className="pl-10"
            />
          </div>

          <div className="w-full md:w-56">
            <Select
              value={monthFilter}
              onValueChange={(val) => {
                setMonthFilter(val);
                pagination.setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih Bulan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Bulan</SelectItem>
                {availableMonths.map((month) => (
                  <SelectItem key={month} value={month}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full md:w-48">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                pagination.setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="SUCCESS">Berhasil</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="FAILED">Gagal</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-6">Waktu &amp; Ref ID</TableHead>
              <TableHead>Provider &amp; Produk</TableHead>
              <TableHead>Nomor Tujuan</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right pr-6">Harga</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length > 0 ? (
              pagination.paginatedItems.map((item) => (
                <TableRow key={item.ref_id}>
                  <TableCell className="pl-6">
                    <p className="font-medium text-slate-900 tabular-nums">
                      {new Date(item.created_at).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <code className="text-xs font-mono text-slate-500">
                      {item.ref_id}
                    </code>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 shrink-0"
                        aria-hidden="true"
                      >
                        <Wallet className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">
                          {item.brand}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.product_name}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-sm font-medium text-slate-800">
                      {item.customer_no}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <StatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="text-right pr-6 font-semibold text-slate-900 tabular-nums">
                    Rp {Number(item.price).toLocaleString("id-ID")}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="p-0">
                  <EmptyState
                    icon={Clock}
                    title="Belum ada riwayat transaksi e-money"
                    description="Transaksi e-money yang diproses akan muncul di sini."
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <TablePagination
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="transaksi"
      />
    </div>
  );
}
