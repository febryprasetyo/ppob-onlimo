"use client";

import type { ComponentProps } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Zap, Wifi, Wallet, CalendarClock } from "lucide-react";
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
          <Zap className="h-4 w-4" aria-hidden="true" />
          Token Listrik
        </TabsTrigger>
        <TabsTrigger value="orbit">
          <Wifi className="h-4 w-4" aria-hidden="true" />
          Internet Orbit
        </TabsTrigger>
        <TabsTrigger value="emoney">
          <Wallet className="h-4 w-4" aria-hidden="true" />
          Top Up E-Money
        </TabsTrigger>
        <TabsTrigger value="recurring">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          Layanan Berkala
        </TabsTrigger>
      </TabsList>

      <TabsContent value="pln" className="mt-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-600" aria-hidden="true" />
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
              <Wifi className="h-4 w-4 text-blue-600" aria-hidden="true" />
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
              <Wallet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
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
              <CalendarClock className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Log Layanan Berkala
            </CardTitle>
            <CardDescription>
              Riwayat pengisian layanan berkala bulanan di luar stasiun ONLIMO.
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
