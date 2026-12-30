"use client";

import type { ComponentProps } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
;
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { HistoryTable } from "@/components/history-table";
import { PlnHistoryTable } from "@/components/pln-history-table";
import { EmoneyHistoryTable } from "@/components/emoney-history-table";
import {
  RecurringHistoryTable,
  RecurringTrxData,
} from "@/components/recurring-history-table";

interface HistoryTabsProps {
  defaultTab: string;
  initialSearch?: string;
  historyPln: ComponentProps<typeof PlnHistoryTable>["data"];
  historyOrbit: ComponentProps<typeof HistoryTable>["data"];
  historyEmoney: ComponentProps<typeof EmoneyHistoryTable>["data"];
  historyRecurring: RecurringTrxData[];
}

export function HistoryTabs({
  defaultTab,
  initialSearch = "",
  historyPln,
  historyOrbit,
  historyEmoney,
  historyRecurring,
}: HistoryTabsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const onTabChange = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <Tabs
      defaultValue={defaultTab}
      onValueChange={onTabChange}
      className="w-full space-y-4"
    >
      <TabsList className="w-full sm:w-fit">
        <TabsTrigger value="pln">
          Token Listrik
        </TabsTrigger>
        <TabsTrigger value="orbit">
          Internet Orbit
        </TabsTrigger>
        <TabsTrigger value="emoney">
          Top Up E-Money
        </TabsTrigger>
        <TabsTrigger value="recurring">
          Internet CCTV
        </TabsTrigger>
      </TabsList>

      <TabsContent value="pln" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              Log Token Listrik PLN
            </CardTitle>
            <CardDescription>
              Riwayat pembelian token listrik stasiun beserta status pengiriman notifikasi WA.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <PlnHistoryTable
              key={initialSearch}
              data={historyPln}
              initialSearch={initialSearch}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="orbit" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              Log Internet Orbit
            </CardTitle>
            <CardDescription>
              Riwayat pengisian paket data modem Orbit dan XL stasiun.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <HistoryTable
              key={initialSearch}
              data={historyOrbit}
              type="ORBIT"
              initialSearch={initialSearch}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="emoney" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              Log Top Up E-Money
            </CardTitle>
            <CardDescription>
              Catatan riwayat pengisian saldo dompet digital.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <EmoneyHistoryTable
              key={initialSearch}
              data={historyEmoney}
              initialSearch={initialSearch}
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="recurring" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              Log Internet CCTV
            </CardTitle>
            <CardDescription>
              Riwayat pengisian kuota internet CCTV mesin HD, PSA, dan mesin lainnya.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <RecurringHistoryTable
              key={initialSearch}
              data={historyRecurring}
              initialSearch={initialSearch}
            />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
