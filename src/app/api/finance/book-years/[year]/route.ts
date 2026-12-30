import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  computeBookYearSummary,
  getBookYear,
  getClosing,
  parseBookYear,
} from "@/lib/book-year";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

type RouteContext = { params: Promise<{ year: string }> };

async function authorize(params: RouteContext["params"], adminOnly: boolean) {
  const session = await getSession().catch(() => null);
  if (!session) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS }),
    };
  }
  if (adminOnly && session.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Hanya admin yang dapat menutup atau membuka tahun buku" },
        { status: 403 }
      ),
    };
  }
  const year = parseBookYear((await params).year);
  if (year === null) {
    return { error: NextResponse.json({ error: "Tahun buku tidak valid" }, { status: 400 }) };
  }
  return { year, username: String(session.username) };
}

/** Rekap satu tahun buku: angka saat ditutup bila sudah ditutup, angka berjalan bila belum. */
export async function GET(_req: Request, { params }: RouteContext) {
  const auth = await authorize(params, false);
  if (auth.error) return auth.error;
  const { year } = auth;

  try {
    const closing = await getClosing(year);
    return NextResponse.json(
      {
        success: true,
        data: {
          year,
          can_close: year < getBookYear(),
          closed_at: closing?.closed_at ?? null,
          closed_by: closing?.closed_by ?? null,
          summary: closing?.summary ?? (await computeBookYearSummary(year)),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("[GET /api/finance/book-years/:year] Error:", error);
    return NextResponse.json({ error: "Gagal memuat rekap tahun buku" }, { status: 500 });
  }
}

/** Tutup buku. */
export async function POST(req: Request, { params }: RouteContext) {
  const auth = await authorize(params, true);
  if (auth.error) return auth.error;
  const { year, username } = auth;

  if (year >= getBookYear()) {
    return NextResponse.json(
      { error: `Tahun buku ${year} belum berakhir, baru bisa ditutup mulai 1 Januari ${year + 1}` },
      { status: 409 }
    );
  }

  const body = await req.json().catch(() => null);
  const acceptOutstanding = body?.accept_outstanding === true;

  try {
    return await db.transaction(async (trx) => {
      if (await getClosing(year, trx)) {
        return NextResponse.json({ error: `Tahun buku ${year} sudah ditutup` }, { status: 409 });
      }

      const summary = await computeBookYearSummary(year, trx);
      if ((summary.pending_count > 0 || summary.invoices.unpaid_count > 0) && !acceptOutstanding) {
        return NextResponse.json(
          {
            error: `Masih ada ${summary.pending_count} transaksi pending dan ${summary.invoices.unpaid_count} pengajuan belum lunas di tahun ${year}`,
          },
          { status: 409 }
        );
      }

      await trx("book_year_closings").insert({
        year,
        closed_by: username,
        summary: JSON.stringify(summary),
      });
      return NextResponse.json({ success: true });
    });
  } catch (error) {
    console.error("[POST /api/finance/book-years/:year] Error:", error);
    return NextResponse.json({ error: "Gagal menutup tahun buku" }, { status: 500 });
  }
}

/** Buka kembali tahun buku yang sudah ditutup. */
export async function DELETE(_req: Request, { params }: RouteContext) {
  const auth = await authorize(params, true);
  if (auth.error) return auth.error;
  const { year, username } = auth;

  try {
    const deleted = await db("book_year_closings").where({ year }).del();
    if (!deleted) {
      return NextResponse.json({ error: `Tahun buku ${year} belum ditutup` }, { status: 404 });
    }
    console.log(`[Tutup Buku] Tahun ${year} dibuka kembali oleh ${username}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/finance/book-years/:year] Error:", error);
    return NextResponse.json({ error: "Gagal membuka kembali tahun buku" }, { status: 500 });
  }
}
