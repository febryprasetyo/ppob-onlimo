import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getDigiflazzBalance } from "@/lib/digiflazzHelper";
import { getSession } from "@/lib/auth";

export async function GET() {
  let session = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const balance = await getDigiflazzBalance();

    // unbilled_total: Onlimo-only (Sum of price where status = 'SUCCESS' AND is_billed = false)
    const [unbilledPln, unbilledOrbit] = await Promise.all([
      db("trx_pln")
        .where({ status: "SUCCESS", is_billed: false })
        .sum("price as total")
        .first(),
      db("trx_orbit")
        .where({ status: "SUCCESS", is_billed: false })
        .sum("price as total")
        .first(),
    ]);

    const totalUnbilled =
      (Number(unbilledPln?.total) || 0) + (Number(unbilledOrbit?.total) || 0);

    // monthly_spending: Sum of price where status = 'SUCCESS' in current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [monthlyPln, monthlyOrbit, monthlyRecurring] = await Promise.all([
      db("trx_pln")
        .where("status", "SUCCESS")
        .andWhere("created_at", ">=", startOfMonth)
        .sum("price as total")
        .first(),
      db("trx_orbit")
        .where("status", "SUCCESS")
        .andWhere("created_at", ">=", startOfMonth)
        .sum("price as total")
        .first(),
      db("trx_recurring")
        .where("status", "SUCCESS")
        .andWhere("created_at", ">=", startOfMonth)
        .sum("price as total")
        .first(),
    ]);

    const monthlySpendingOnlimo =
      (Number(monthlyPln?.total) || 0) + (Number(monthlyOrbit?.total) || 0);
    const monthlySpendingRecurring = Number(monthlyRecurring?.total) || 0;
    const totalMonthly = monthlySpendingOnlimo + monthlySpendingRecurring;

    return NextResponse.json(
      {
        digiflazz_balance: balance,
        unbilled_total: totalUnbilled,
        monthly_spending: totalMonthly,
        monthly_spending_onlimo: monthlySpendingOnlimo,
        monthly_spending_recurring: monthlySpendingRecurring,
        month_name: new Intl.DateTimeFormat("id-ID", { month: "long" }).format(
          new Date()
        ),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return NextResponse.json(
      { error: "Gagal memuat statistik dashboard" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
