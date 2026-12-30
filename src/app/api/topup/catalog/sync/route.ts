import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { syncPriceListToDb } from "@/lib/digiflazz-service";
import { syncDigiflazzToTopupCatalog } from "@/lib/topup/catalog-importer";

const ALLOWED_SOURCES = ["digiflazz_api", "local_cache"] as const;
type SyncSource = (typeof ALLOWED_SOURCES)[number];

export async function POST(req: Request) {
  // TODO(security): Validate CSRF token when app-wide CSRF middleware is introduced
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Akses ditolak. Hanya admin yang dapat menyinkronkan katalog." },
      { status: 403 }
    );
  }

  try {
    let source: SyncSource = "digiflazz_api";
    const rawBody = await req.text();
    if (rawBody.trim().length > 0) {
      let parsed: { source?: unknown };
      try {
        parsed = JSON.parse(rawBody) as { source?: unknown };
      } catch {
        return NextResponse.json(
          { success: false, error: "Format JSON request tidak valid" },
          { status: 400 }
        );
      }

      if (parsed?.source !== undefined) {
        if (typeof parsed.source !== "string" || !ALLOWED_SOURCES.includes(parsed.source as SyncSource)) {
          return NextResponse.json(
            { success: false, error: "Parameter source tidak valid" },
            { status: 400 }
          );
        }
        source = parsed.source as SyncSource;
      }
    }

    const syncedBy = String(session.username || "admin");

    if (source === "digiflazz_api") {
      const result = await syncPriceListToDb(syncedBy);
      if (!result.success) {
        return NextResponse.json(
          {
            success: false,
            error:
              result.message ||
              "Gagal mengambil daftar harga dari Digiflazz. Coba sinkronkan dari Daftar Harga Tersimpan.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        source: "digiflazz_api",
        digiflazzCount: result.count,
        data: result.topupSync,
        message: `Berhasil sinkronisasi ${result.count} produk Digiflazz ke katalog Topup (${result.topupSync?.importedCount ?? 0} produk, ${result.topupSync?.activeCount ?? 0} aktif). ${result.internetBillMessage}`,
      });
    }

    const syncResult = await syncDigiflazzToTopupCatalog(syncedBy);
    return NextResponse.json(
      {
        success: syncResult.success,
        source: "local_cache",
        data: syncResult,
        message: syncResult.success
          ? `Berhasil menyinkronkan ${syncResult.importedCount} produk (${syncResult.activeCount} aktif, ${syncResult.inactiveCount} nonaktif/gangguan, ${syncResult.rejectedCount} di luar cakupan)`
          : syncResult.errors[0] || "Gagal menyinkronkan katalog Topup",
      },
      { status: syncResult.success ? 200 : 500 }
    );
  } catch (error) {
    console.error("Topup Catalog Sync Error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memproses sinkronisasi katalog" },
      { status: 500 }
    );
  }
}
