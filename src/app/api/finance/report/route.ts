import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";

interface ReportTrxRow {
  created_at: string | Date;
  asset_name: string;
  group_name?: string | null;
  detail: string | null;
  sku?: string | null;
  price: number | string;
  status: string;
}

const VALID_SCOPES = new Set(["all", "onlimo", "recurring"]);

export async function GET(req: Request) {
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

  const { searchParams } = new URL(req.url);
  const monthParam = searchParams.get("month");
  const yearParam = searchParams.get("year");
  const scope = searchParams.get("scope") || "all";
  const groupIdParam = searchParams.get("group_id");

  if (!monthParam || !yearParam) {
    return NextResponse.json(
      { error: "Month and year are required" },
      { status: 400 }
    );
  }

  const monthNum = Number(monthParam);
  const yearNum = Number(yearParam);
  if (
    !Number.isInteger(monthNum) ||
    monthNum < 1 ||
    monthNum > 12 ||
    !Number.isInteger(yearNum) ||
    yearNum < 2000 ||
    yearNum > 2100
  ) {
    return NextResponse.json(
      { error: "Invalid month or year" },
      { status: 400 }
    );
  }

  if (!VALID_SCOPES.has(scope)) {
    return NextResponse.json(
      { error: "Invalid scope. Must be all, onlimo, or recurring" },
      { status: 400 }
    );
  }

  let groupId: number | null = null;
  if (groupIdParam !== null && groupIdParam !== "") {
    const parsedGroupId = Number(groupIdParam);
    if (!Number.isInteger(parsedGroupId) || parsedGroupId <= 0) {
      return NextResponse.json(
        { error: "Invalid group_id" },
        { status: 400 }
      );
    }
    groupId = parsedGroupId;
  }

  try {
    const monthStr = String(monthNum).padStart(2, "0");
    const yearStr = String(yearNum);
    const lastDay = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
    const startTs = `${yearStr}-${monthStr}-01 00:00:00+07:00`;
    const endTs = `${yearStr}-${monthStr}-${String(lastDay).padStart(
      2,
      "0"
    )} 23:59:59.999+07:00`;

    const includeOnlimo = scope === "all" || scope === "onlimo";
    const includeRecurring = scope === "all" || scope === "recurring";

    let plnTrx: ReportTrxRow[] = [];
    let orbitTrx: ReportTrxRow[] = [];
    let recurringTrx: ReportTrxRow[] = [];

    if (includeOnlimo) {
      [plnTrx, orbitTrx] = await Promise.all([
        db("trx_pln")
          .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
          .select(
            "trx_pln.created_at",
            "assets_pln.nama_stasiun as asset_name",
            "trx_pln.token_sn as detail",
            "trx_pln.status",
            "trx_pln.price"
          )
          .whereBetween("trx_pln.created_at", [startTs, endTs])
          .andWhere("trx_pln.status", "SUCCESS"),
        db("trx_orbit")
          .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
          .select(
            "trx_orbit.created_at",
            "assets_orbit.nama_stasiun as asset_name",
            "trx_orbit.sn_ref as detail",
            "trx_orbit.status",
            "trx_orbit.price"
          )
          .whereBetween("trx_orbit.created_at", [startTs, endTs])
          .andWhere("trx_orbit.status", "SUCCESS"),
      ]);
    }

    if (includeRecurring) {
      const recurringQuery = db("trx_recurring")
        .select(
          "trx_recurring.created_at",
          "trx_recurring.lokasi_snapshot as asset_name",
          "trx_recurring.group_name_snapshot as group_name",
          "trx_recurring.sn_ref as detail",
          "trx_recurring.sku",
          "trx_recurring.price",
          "trx_recurring.status"
        )
        .whereBetween("trx_recurring.created_at", [startTs, endTs])
        .andWhere("trx_recurring.status", "SUCCESS");

      if (groupId !== null) {
        recurringQuery.andWhere("trx_recurring.group_id", groupId);
      }

      recurringTrx = await recurringQuery;
    }

    const allTrx = [
      ...plnTrx.map((t) => ({ ...t, category: "PLN" })),
      ...orbitTrx.map((t) => ({ ...t, category: "ORBIT" })),
      ...recurringTrx.map((t) => ({ ...t, category: "RECURRING" })),
    ];
    allTrx.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    const plnSum = plnTrx.reduce((acc, curr) => acc + Number(curr.price || 0), 0);
    const orbitSum = orbitTrx.reduce(
      (acc, curr) => acc + Number(curr.price || 0),
      0
    );
    const recurringSum = recurringTrx.reduce(
      (acc, curr) => acc + Number(curr.price || 0),
      0
    );

    const summary = {
      pln: plnSum,
      orbit: orbitSum,
      recurring: recurringSum,
      total: plnSum + orbitSum + recurringSum,
    };

    return NextResponse.json({
      success: true,
      data: {
        summary,
        details: allTrx,
      },
    });
  } catch (error) {
    console.error("Report Error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil laporan realisasi keuangan" },
      { status: 500 }
    );
  }
}
