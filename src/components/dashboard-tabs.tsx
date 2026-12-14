"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Zap, Wifi } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AssetTable } from "@/components/asset-table";

interface DashboardTabsProps {
  defaultTab: string;
  assetsPln: any[];
  assetsOrbit: any[];
}

export function DashboardTabs({
  defaultTab,
  assetsPln,
  assetsOrbit,
}: DashboardTabsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const onTabChange = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <Tabs defaultValue={defaultTab} onValueChange={onTabChange} className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="pln">
            <Zap className="h-4 w-4" aria-hidden="true" />
            Token Listrik ({assetsPln.length})
          </TabsTrigger>
          <TabsTrigger value="orbit">
            <Wifi className="h-4 w-4" aria-hidden="true" />
            Internet Orbit ({assetsOrbit.length})
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="pln" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Daftar Aset Token Listrik
              </CardTitle>
              <CardDescription>
                Pilih satu atau beberapa stasiun untuk eksekusi pembelian token bulan ini.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="tabular-nums">
              {assetsPln.length} Stasiun
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <AssetTable assets={assetsPln} type="PLN" />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="orbit" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 flex flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Daftar Aset Internet Orbit
              </CardTitle>
              <CardDescription>
                Pilih stasiun untuk pengisian paket data modem Orbit atau XL.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="tabular-nums">
              {assetsOrbit.length} Stasiun
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <AssetTable assets={assetsOrbit} type="ORBIT" />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
