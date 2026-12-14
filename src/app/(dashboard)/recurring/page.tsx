import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { RecurringClient } from "@/components/recurring/recurring-client";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

function RecurringLoadingFallback() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-14 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}

export default function RecurringPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Layanan Berkala (Non-Onlimo)"
        description="Kelola target pengisian berkala di luar stasiun ONLIMO seperti paket internet Telkomsel 5GB."
      />

      <Suspense fallback={<RecurringLoadingFallback />}>
        <RecurringClient />
      </Suspense>
    </div>
  );
}
