import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPriceList, syncPriceListToDb } from "@/lib/digiflazz-service";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await getPriceList();

    return NextResponse.json({
      success: result.success,
      data: result.data,
      message: result.message,
    });
  } catch (error) {
    console.error("Price List GET Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal memuat daftar harga",
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  // TODO(security): Validate CSRF token when app-wide CSRF middleware is introduced
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Akses ditolak. Hanya admin yang dapat menyinkronkan daftar harga." },
      { status: 403 }
    );
  }

  try {
    const result = await syncPriceListToDb(String(session.username || "admin"));

    return NextResponse.json({
      success: result.success,
      message: result.success
        ? `Berhasil sinkronisasi ${result.count} produk Digiflazz, menghapus ${result.removedCount ?? 0} produk yang sudah tidak ada di Digiflazz, dan memperbarui ${result.topupSync?.importedCount ?? 0} produk katalog Topup (${result.topupSync?.activeCount ?? 0} aktif). ${result.internetBillMessage}`
        : result.message || "Gagal sinkronisasi data",
      count: result.count,
      removedCount: result.removedCount,
      missingSkusInUse: result.missingSkusInUse,
      topupSync: result.topupSync,
    });
  } catch (error) {
    console.error("Price List POST Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Gagal memperbarui daftar harga",
      },
      { status: 500 }
    );
  }
}
