"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, RefreshCw, Tag, X  } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination, usePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { getPriceList, syncPriceList } from "@/services/digiflazz";

function PriceListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { toast } = useToast();

  const initialCategory = searchParams.get("category");

  const [prices, setPrices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingSkus, setMissingSkus] = useState<{ sku: string; usedBy: string[] }[]>([]);
  const [search, setSearch] = useState("");

  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    initialCategory
  );
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);

  const updateCategory = (cat: string | null) => {
    setSelectedCategory(cat);
    setSelectedBrand(null);

    const params = new URLSearchParams(searchParams.toString());
    if (cat) {
      params.set("category", cat);
    } else {
      params.delete("category");
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const fetchPrices = async () => {
    setLoading(true);
    setError(null);
    const json = await getPriceList();
    if (json.success) {
      setPrices(json.data);
    } else {
      setError(json.message || "Gagal memuat daftar harga.");
      setPrices([]);
    }
    setLoading(false);
  };

  const handleUpdateData = async () => {
    setSyncing(true);
    setError(null);
    const json = await syncPriceList();
    if (json.success) {
      setMissingSkus(json.missingSkusInUse || []);
      await fetchPrices();
      toast({
        title: "Sinkronisasi Berhasil",
        description: json.message || "Daftar harga berhasil diperbarui.",
        variant: "success",
      });
    } else {
      setError(json.message || "Gagal memperbarui data dari Digiflazz.");
      toast({
        title: "Sinkronisasi Gagal",
        description: json.message || "Gagal memperbarui data dari Digiflazz.",
        variant: "error",
      });
    }
    setSyncing(false);
  };

  useEffect(() => {
    let active = true;
    getPriceList().then((json) => {
      if (!active) return;
      if (json.success) {
        setPrices(json.data);
      } else {
        setError(json.message || "Gagal memuat daftar harga.");
        setPrices([]);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const list = Array.from(new Set(prices.map((p) => p.category)));
    return list.sort();
  }, [prices]);

  const brands = useMemo(() => {
    if (!selectedCategory) return [];
    const list = Array.from(
      new Set(
        prices
          .filter((p) => p.category === selectedCategory)
          .map((p) => p.brand)
      )
    );
    return list.sort();
  }, [prices, selectedCategory]);

  const filteredPrices = useMemo(() => {
    return prices.filter((p) => {
      const matchSearch =
        (p.product_name?.toLowerCase().includes(search.toLowerCase()) || "") ||
        (p.buyer_sku_code?.toLowerCase().includes(search.toLowerCase()) || "");
      const matchCategory = selectedCategory
        ? p.category === selectedCategory
        : true;
      const matchBrand = selectedBrand ? p.brand === selectedBrand : true;

      return matchSearch && matchCategory && matchBrand;
    });
  }, [prices, search, selectedCategory, selectedBrand]);

  const pagination = usePagination(filteredPrices, 20);

  const handleCategoryChange = (cat: string | null) => {
    updateCategory(cat);
    pagination.setPage(1);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(price);
  };

  const clearFilters = () => {
    updateCategory(null);
    setSearch("");
    pagination.setPage(1);
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Daftar Harga (HPP)"
        description="Katalog produk dan tarif modal (HPP) terbaru dari Digiflazz."
        badge={
          <Badge variant="secondary" className="tabular-nums">
            {filteredPrices.length} Produk
          </Badge>
        }
        actions={
          <Button
            onClick={handleUpdateData}
            disabled={syncing || loading}
          >
            <RefreshCw
              className={cn("h-4 w-4", syncing && "animate-spin")}
              aria-hidden="true"
            />
            {syncing ? "Menyinkronkan..." : "Update dari Digiflazz"}
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Cari nama produk atau kode SKU..."
                className="pl-10"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  pagination.setPage(1);
                }}
              />
            </div>

            <div className="w-full md:w-64">
              <Select
                value={selectedCategory || "all"}
                onValueChange={(val) =>
                  handleCategoryChange(val === "all" ? null : val)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Kategori Produk" />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  <SelectItem value="all">Semua Kategori</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(selectedCategory || selectedBrand || search) && (
              <Button
                variant="outline"
                onClick={clearFilters}
                className="shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Reset
              </Button>
            )}
          </div>

          {selectedCategory && brands.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs font-medium text-slate-500 mr-1">
                Brand:
              </span>
              {brands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => {
                    setSelectedBrand(selectedBrand === brand ? null : brand);
                    pagination.setPage(1);
                  }}
                  className={cn(
                    "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                    selectedBrand === brand
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {brand}
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span>{error}</span>
        </div>
      )}

      {missingSkus.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <p className="font-semibold">
            Kode SKU berikut tidak ada di Digiflazz, tetapi masih dipakai. Ganti
            dengan SKU lain agar transaksi dan pengajuan tidak bermasalah.
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
            {missingSkus.map((item) => (
              <li key={item.sku}>
                <code className="font-mono text-xs">{item.sku}</code>:{" "}
                {item.usedBy.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Data Table */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Informasi Produk</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Kode SKU</TableHead>
                  <TableHead className="text-right">Harga (HPP)</TableHead>
                  <TableHead className="text-center pr-6">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && !syncing ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5} className="px-6 py-4">
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredPrices.length > 0 ? (
                  pagination.paginatedItems.map((product: any, idx: number) => {
                    const isActive =
                      product.buyer_product_status &&
                      product.seller_product_status;
                    return (
                      <TableRow key={product.buyer_sku_code || idx}>
                        <TableCell className="pl-6">
                          <p className="font-semibold text-slate-900">
                            {product.product_name}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <Badge variant="secondary">{product.category}</Badge>
                            {product.type && (
                              <span className="text-xs text-slate-500">
                                {product.type}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-slate-800">
                            {product.brand}
                          </span>
                        </TableCell>
                        <TableCell>
                          <code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                            {product.buyer_sku_code}
                          </code>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-slate-900 tabular-nums">
                          {formatPrice(product.price)}
                        </TableCell>
                        <TableCell className="text-center pr-6">
                          <StatusBadge
                            status={isActive ? "ACTIVE" : "OFFLINE"}
                            label={isActive ? "Aktif" : "Gangguan"}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="p-0">
                      <EmptyState
                        icon={Tag}
                        title="Produk tidak ditemukan"
                        description="Tidak ada produk yang cocok dengan filter pencarian saat ini."
                        action={
                          <Button variant="outline" onClick={clearFilters}>
                            Reset Filter
                          </Button>
                        }
                      />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {!(loading && !syncing) && (
            <TablePagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              pageSizeOptions={[20, 50, 100]}
              itemLabel="produk"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PriceListPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <PriceListContent />
    </Suspense>
  );
}
