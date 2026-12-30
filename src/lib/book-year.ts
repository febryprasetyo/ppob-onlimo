import type { Knex } from "knex";
import db from "@/lib/db";

/**
 * Tahun buku = tahun kalender WIB (Asia/Jakarta), apa pun zona waktu server.
 * Transaksi masuk tahun buku menurut created_at, pengajuan deposit menurut period.
 */

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface BookYearCategoryTotal {
  count: number;
  total: number;
  pending: number;
}

export interface BookYearSummary {
  pln: BookYearCategoryTotal;
  orbit: BookYearCategoryTotal;
  recurring: BookYearCategoryTotal;
  emoney: BookYearCategoryTotal;
  topup: BookYearCategoryTotal;
  total_realisasi: number;
  pending_count: number;
  invoices: {
    paid_count: number;
    paid_total: number;
    unpaid_count: number;
    unpaid_total: number;
  };
}

export interface BookYearClosing {
  year: number;
  closed_by: string;
  closed_at: string | Date;
  summary: BookYearSummary;
}

export function getBookYear(date: string | Date = new Date()): number {
  return new Date(new Date(date).getTime() + WIB_OFFSET_MS).getUTCFullYear();
}

/** Returns null when the value is not a usable year. */
export function parseBookYear(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= 2000 && year <= 2100 ? year : null;
}

/** Half-open range [start, end) for timestamptz columns. */
export function bookYearRange(year: number): { start: string; end: string } {
  return {
    start: `${year}-01-01T00:00:00+07:00`,
    end: `${year + 1}-01-01T00:00:00+07:00`,
  };
}

export async function getClosing(
  year: number,
  conn: Knex = db
): Promise<BookYearClosing | undefined> {
  return conn("book_year_closings").where({ year }).first();
}

/** Every book year that has data, plus the current one, newest first. */
export async function listBookYears(): Promise<number[]> {
  const [trxRows, invoiceRow] = await Promise.all([
    Promise.all(
      ["trx_pln", "trx_orbit", "trx_recurring", "trx_emoney", "topup_transactions"].map((t) =>
        db(t).min("created_at as first").first()
      )
    ),
    db("invoices")
      .select(
        db.raw("EXTRACT(YEAR FROM MIN(period))::int AS first"),
        db.raw("EXTRACT(YEAR FROM MAX(period))::int AS last")
      )
      .first(),
  ]);

  const current = getBookYear();
  const known = [current];
  for (const row of trxRows) {
    if (row?.first) known.push(getBookYear(row.first));
  }
  if (invoiceRow?.first) known.push(invoiceRow.first, invoiceRow.last);

  const min = Math.min(...known);
  const max = Math.max(...known);
  return Array.from({ length: max - min + 1 }, (_, i) => max - i);
}

export async function computeBookYearSummary(
  year: number,
  conn: Knex = db
): Promise<BookYearSummary> {
  const { start, end } = bookYearRange(year);

  const sumTable = async (table: string, priceColumn: string): Promise<BookYearCategoryTotal> => {
    const row = await conn(table)
      .where("created_at", ">=", start)
      .where("created_at", "<", end)
      .select(
        conn.raw("COUNT(*) FILTER (WHERE status = 'SUCCESS') AS count"),
        conn.raw("COALESCE(SUM(??) FILTER (WHERE status = 'SUCCESS'), 0) AS total", [priceColumn]),
        conn.raw("COUNT(*) FILTER (WHERE status NOT IN ('SUCCESS', 'FAILED')) AS pending")
      )
      .first();
    return {
      count: Number(row.count),
      total: Number(row.total),
      pending: Number(row.pending),
    };
  };

  const pln = await sumTable("trx_pln", "price");
  const orbit = await sumTable("trx_orbit", "price");
  const recurring = await sumTable("trx_recurring", "price");
  const emoney = await sumTable("trx_emoney", "price");
  const topup = await sumTable("topup_transactions", "deposit_price_snapshot");

  const inv = await conn("invoices")
    .where("period", ">=", `${year}-01-01`)
    .where("period", "<", `${year + 1}-01-01`)
    .select(
      conn.raw("COUNT(*) FILTER (WHERE status = 'PAID') AS paid_count"),
      conn.raw("COALESCE(SUM(total_amount) FILTER (WHERE status = 'PAID'), 0) AS paid_total"),
      conn.raw("COUNT(*) FILTER (WHERE status = 'UNPAID') AS unpaid_count"),
      conn.raw("COALESCE(SUM(total_amount) FILTER (WHERE status = 'UNPAID'), 0) AS unpaid_total")
    )
    .first();

  const categories = [pln, orbit, recurring, emoney, topup];
  return {
    pln,
    orbit,
    recurring,
    emoney,
    topup,
    total_realisasi: categories.reduce((acc, c) => acc + c.total, 0),
    pending_count: categories.reduce((acc, c) => acc + c.pending, 0),
    invoices: {
      paid_count: Number(inv.paid_count),
      paid_total: Number(inv.paid_total),
      unpaid_count: Number(inv.unpaid_count),
      unpaid_total: Number(inv.unpaid_total),
    },
  };
}
