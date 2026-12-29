import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getBookYear } from "@/lib/book-year";

export interface OperationalNotification {
  id: string;
  type: "error" | "warning" | "info";
  title: string;
  description: string;
  href: string;
  timestamp: string;
}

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
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      plnIssues,
      orbitIssues,
      recurringIssues,
      topupIssues,
      unpaidInvoices,
      unsentPlnCountRow,
      unsentOrbitCountRow,
    ] = await Promise.all([
      db("trx_pln")
        .join("assets_pln", "trx_pln.asset_id", "assets_pln.id")
        .select(
          "trx_pln.ref_id",
          "trx_pln.status",
          "trx_pln.message",
          "trx_pln.created_at",
          "assets_pln.nama_stasiun"
        )
        .where("trx_pln.created_at", ">=", last24h)
        .whereIn("trx_pln.status", ["FAILED", "PENDING"])
        .orderBy("trx_pln.created_at", "desc")
        .limit(4),
      db("trx_orbit")
        .join("assets_orbit", "trx_orbit.asset_id", "assets_orbit.id")
        .select(
          "trx_orbit.ref_id",
          "trx_orbit.status",
          "trx_orbit.message",
          "trx_orbit.created_at",
          "assets_orbit.nama_stasiun"
        )
        .where("trx_orbit.created_at", ">=", last24h)
        .whereIn("trx_orbit.status", ["FAILED", "PENDING"])
        .orderBy("trx_orbit.created_at", "desc")
        .limit(4),
      db("trx_recurring")
        .select(
          "ref_id",
          "status",
          "message",
          "lokasi_snapshot",
          "group_name_snapshot",
          "created_at"
        )
        .where("created_at", ">=", last24h)
        .whereIn("status", ["FAILED", "PENDING"])
        .orderBy("created_at", "desc")
        .limit(4),
      db("topup_transactions")
        .select(
          "reference",
          "category",
          "customer_target",
          "status",
          "supplier_message",
          "created_at"
        )
        .where("created_at", ">=", last24h)
        .whereIn("status", ["FAILED", "PENDING", "SUBMITTED"])
        .orderBy("created_at", "desc")
        .limit(4),
      db("invoices")
        .select("id", "invoice_no", "total_amount", "created_at")
        .where("status", "UNPAID")
        .orderBy("created_at", "desc")
        .limit(5),
      db("trx_pln")
        .where("created_at", ">=", last7d)
        .andWhere("status", "SUCCESS")
        .whereNull("wa_sent_at")
        .count("ref_id as cnt")
        .first(),
      db("trx_orbit")
        .where("created_at", ">=", last7d)
        .andWhere("status", "SUCCESS")
        .whereNull("wa_sent_at")
        .count("ref_id as cnt")
        .first(),
    ]);

    const notifications: OperationalNotification[] = [];

    for (const trx of plnIssues) {
      const isFailed = trx.status === "FAILED";
      notifications.push({
        id: `pln-${trx.ref_id}-${trx.status}`,
        type: isFailed ? "error" : "warning",
        title: isFailed
          ? `Transaksi PLN Gagal: ${trx.nama_stasiun}`
          : `Transaksi PLN Pending: ${trx.nama_stasiun}`,
        description: trx.message || `Ref ${trx.ref_id}`,
        href: `/history?tab=pln&year=${getBookYear(trx.created_at)}&q=${encodeURIComponent(trx.ref_id)}`,
        timestamp: new Date(trx.created_at).toISOString(),
      });
    }

    for (const trx of orbitIssues) {
      const isFailed = trx.status === "FAILED";
      notifications.push({
        id: `orbit-${trx.ref_id}-${trx.status}`,
        type: isFailed ? "error" : "warning",
        title: isFailed
          ? `Transaksi Orbit Gagal: ${trx.nama_stasiun}`
          : `Transaksi Orbit Pending: ${trx.nama_stasiun}`,
        description: trx.message || `Ref ${trx.ref_id}`,
        href: `/history?tab=orbit&year=${getBookYear(trx.created_at)}&q=${encodeURIComponent(trx.ref_id)}`,
        timestamp: new Date(trx.created_at).toISOString(),
      });
    }

    for (const trx of recurringIssues) {
      const isFailed = trx.status === "FAILED";
      notifications.push({
        id: `recurring-${trx.ref_id}-${trx.status}`,
        type: isFailed ? "error" : "warning",
        title: isFailed
          ? `Layanan Berkala Gagal: ${trx.lokasi_snapshot}`
          : `Layanan Berkala Pending: ${trx.lokasi_snapshot}`,
        description: `${trx.group_name_snapshot} • ${trx.message || `Ref ${trx.ref_id}`}`,
        href: `/history?tab=recurring&year=${getBookYear(trx.created_at)}&q=${encodeURIComponent(trx.ref_id)}`,
        timestamp: new Date(trx.created_at).toISOString(),
      });
    }

    for (const trx of topupIssues) {
      const isFailed = trx.status === "FAILED";
      notifications.push({
        id: `topup-${trx.reference}-${trx.status}`,
        type: isFailed ? "error" : "warning",
        title: isFailed
          ? `Topup ${trx.category} Gagal`
          : `Topup ${trx.category} Menunggu`,
        description: `${trx.customer_target} • ${trx.supplier_message || trx.reference}`,
        href: "/topup",
        timestamp: new Date(trx.created_at).toISOString(),
      });
    }

    for (const inv of unpaidInvoices) {
      notifications.push({
        id: `inv-${inv.id}`,
        type: "info",
        title: `Invoice Belum Dibayar: ${inv.invoice_no}`,
        description: `Nominal Rp ${Number(inv.total_amount || 0).toLocaleString("id-ID")}`,
        href: `/finance/invoice/${inv.id}`,
        timestamp: new Date(inv.created_at).toISOString(),
      });
    }

    const unsentPln = Number(unsentPlnCountRow?.cnt || 0);
    if (unsentPln > 0) {
      notifications.push({
        id: `wa-unsent-pln-${unsentPln}`,
        type: "info",
        title: `${unsentPln} Struk PLN Belum Terkirim ke WA`,
        description: "Transaksi berhasil 7 hari terakhir yang menunggu pengiriman WA",
        href: "/history?tab=pln",
        timestamp: new Date().toISOString(),
      });
    }

    const unsentOrbit = Number(unsentOrbitCountRow?.cnt || 0);
    if (unsentOrbit > 0) {
      notifications.push({
        id: `wa-unsent-orbit-${unsentOrbit}`,
        type: "info",
        title: `${unsentOrbit} Struk Orbit Belum Terkirim ke WA`,
        description: "Transaksi berhasil 7 hari terakhir yang menunggu pengiriman WA",
        href: "/history?tab=orbit",
        timestamp: new Date().toISOString(),
      });
    }

    const priorityWeight: Record<OperationalNotification["type"], number> = {
      error: 0,
      warning: 1,
      info: 2,
    };

    notifications.sort((a, b) => {
      if (priorityWeight[a.type] !== priorityWeight[b.type]) {
        return priorityWeight[a.type] - priorityWeight[b.type];
      }
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });

    return NextResponse.json(
      { success: true, notifications: notifications.slice(0, 12) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat notifikasi" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
