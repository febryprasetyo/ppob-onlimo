import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getBookYear, listBookYears } from "@/lib/book-year";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET() {
  const session = await getSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const years = await listBookYears();
    return NextResponse.json(
      {
        success: true,
        data: { current_year: getBookYear(), is_admin: session.role === "admin", years },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/finance/book-years] Error:", error);
    return NextResponse.json({ error: "Gagal memuat tahun buku" }, { status: 500 });
  }
}
