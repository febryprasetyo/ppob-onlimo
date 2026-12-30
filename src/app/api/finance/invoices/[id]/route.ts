import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getClosing } from "@/lib/book-year";

const INVOICE_STATUSES = new Set(["UNPAID", "PAID", "CANCELLED"]);

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const invoice = await db("invoices").where("id", id).first();
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

    const items = await db("invoice_items").where("invoice_id", id);

    return NextResponse.json({ ...invoice, items });
  } catch (error) {
    console.error("[GET /api/finance/invoices/:id] Error:", error);
    return NextResponse.json({ error: "Gagal memuat invoice" }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const { status } = await req.json();
    if (!INVOICE_STATUSES.has(status)) {
      return NextResponse.json({ error: "Status invoice tidak valid" }, { status: 400 });
    }

    const invoice = await db("invoices")
      .where("id", id)
      .select("status", db.raw("EXTRACT(YEAR FROM period)::int AS year"))
      .first();
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

    // Setelah tutup buku, sisa pengajuan yang belum lunas masih boleh diselesaikan;
    // yang sudah selesai tidak boleh berubah lagi.
    if (invoice.status !== "UNPAID" && (await getClosing(invoice.year))) {
      return NextResponse.json(
        { error: `Tahun buku ${invoice.year} sudah ditutup` },
        { status: 409 }
      );
    }

    await db("invoices").where("id", id).update({
      status,
      updated_at: db.fn.now(),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PATCH /api/finance/invoices/:id] Error:", error);
    return NextResponse.json({ error: "Gagal memperbarui status invoice" }, { status: 500 });
  }
}
