import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getBookYear, parseBookYear } from "@/lib/book-year";

export async function GET(req: Request) {
  const session = await getSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const yearParam = new URL(req.url).searchParams.get("year");
  const year = yearParam === null ? getBookYear() : parseBookYear(yearParam);
  if (year === null) {
    return NextResponse.json({ error: "Tahun buku tidak valid" }, { status: 400 });
  }

  try {
    const invoices = await db("invoices")
      .where("period", ">=", `${year}-01-01`)
      .where("period", "<", `${year + 1}-01-01`)
      .orderBy("created_at", "desc");
    return NextResponse.json({ success: true, data: invoices });
  } catch (error) {
    console.error("[GET /api/finance/invoices] Error:", error);
    return NextResponse.json({ error: "Gagal memuat pengajuan deposit" }, { status: 500 });
  }
}
