import React from "react";

export interface MonthlyRecapItem {
  yearMonth: string;
  monthLabel: string;
  stationCount: number;
  trxCount: number;
  totalPrice: number;
  stations: Array<{
    ref_id: string;
    nama_stasiun: string;
    category: "pln" | "orbit";
    id_customer?: string;
    price: number;
    receiptPrice: number;
    token_sn?: string;
    created_at: string;
    keterangan?: string;
    detail_lokasi?: string;
    provinsi?: string;
    kabupaten?: string;
  }>;
}

export interface EditableRecapRow {
  yearMonth: string;
  monthLabel: string;
  stationCountLabel: string;
  trxCountLabel: string;
  totalPriceLabel: string;
}

export interface EditableRecapDraft {
  title: string;
  subtitle: string;
  rows: EditableRecapRow[];
  grandTotalLabel: string;
  grandTotalStationsLabel: string;
  grandTotalTrxLabel: string;
  grandTotalPriceLabel: string;
}

export function buildRecapDraft(params: {
  recapData: MonthlyRecapItem[];
  startMonthLabel: string;
  endMonthLabel: string;
  grandTotalStations: number;
  grandTotalTrx: number;
  grandTotalPrice: number;
  formatRupiah: (amount: number) => string;
}): EditableRecapDraft {
  const {
    recapData,
    startMonthLabel,
    endMonthLabel,
    grandTotalStations,
    grandTotalTrx,
    grandTotalPrice,
    formatRupiah,
  } = params;

  return {
    title: "REKAPAN PEMBELIAN STRUK TRANSAKSI PER BULAN",
    subtitle: `Periode: ${startMonthLabel} s/d ${endMonthLabel}`,
    rows: recapData.map((item) => ({
      yearMonth: item.yearMonth,
      monthLabel: item.monthLabel,
      stationCountLabel: `${item.stationCount} stasiun`,
      trxCountLabel: `${item.trxCount} transaksi`,
      totalPriceLabel: `Rp ${formatRupiah(item.totalPrice)}`,
    })),
    grandTotalLabel: "GRAND TOTAL",
    grandTotalStationsLabel: `${grandTotalStations} stasiun`,
    grandTotalTrxLabel: `${grandTotalTrx} transaksi`,
    grandTotalPriceLabel: `Rp ${formatRupiah(grandTotalPrice)}`,
  };
}

interface MonthlyRecapPrintProps {
  recapData: MonthlyRecapItem[];
  startMonthLabel: string;
  endMonthLabel: string;
  periodSubtitle?: string;
  categoryLabel?: string;
  priceBasisLabel?: string;
  grandTotalStations: number;
  grandTotalTrx: number;
  grandTotalPrice: number;
  formatRupiah: (amount: number) => string;
  editedDraft?: EditableRecapDraft | null;
}

export function MonthlyRecapPrint({
  recapData,
  startMonthLabel,
  endMonthLabel,
  grandTotalStations,
  grandTotalTrx,
  grandTotalPrice,
  formatRupiah,
  editedDraft,
}: MonthlyRecapPrintProps) {
  const draft =
    editedDraft ||
    buildRecapDraft({
      recapData,
      startMonthLabel,
      endMonthLabel,
      grandTotalStations,
      grandTotalTrx,
      grandTotalPrice,
      formatRupiah,
    });

  return (
    <div className="theme-light report-page report-recap-page">
      {/* Kop Surat Header - Full Width Kanan Kiri */}
      <div style={{ width: "100%", marginBottom: "18px" }}>
        <img
          src="/kop-surat.jpg"
          alt="Kop Surat"
          className="report-recap-header-img"
          style={{
            width: "100%",
            height: "auto",
            display: "block",
            margin: "0",
          }}
        />
      </div>

      {/* Judul & Sub Periode */}
      <div style={{ textAlign: "center", marginBottom: "20px" }}>
        <h1
          style={{
            fontSize: "16px",
            fontWeight: 900,
            margin: "0 0 6px 0",
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            color: "#0f172a",
          }}
        >
          {draft.title}
        </h1>
        <p
          style={{
            fontSize: "13px",
            fontWeight: 700,
            color: "#334155",
            margin: 0,
          }}
        >
          {draft.subtitle}
        </p>
      </div>

      {/* Recap Table */}
      <table
        className="report-summary-table"
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginBottom: "16px",
        }}
      >
        <thead>
          <tr style={{ backgroundColor: "#f1f5f9" }}>
            <th style={{ width: "40px", textAlign: "center" }}>No</th>
            <th>Periode Bulan</th>
            <th style={{ textAlign: "center" }}>Total Stasiun</th>
            <th style={{ textAlign: "center" }}>Total Transaksi</th>
            <th style={{ textAlign: "right" }}>Total Harga Pembelian (Rp)</th>
          </tr>
        </thead>
        <tbody>
          {draft.rows.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                style={{ textAlign: "center", padding: "16px", color: "#94a3b8" }}
              >
                Tidak ada data transaksi pada rentang bulan yang dipilih.
              </td>
            </tr>
          ) : (
            draft.rows.map((item, idx) => (
              <tr key={item.yearMonth}>
                <td style={{ textAlign: "center", fontWeight: 700 }}>{idx + 1}</td>
                <td style={{ fontWeight: 800, color: "#1e293b" }}>{item.monthLabel}</td>
                <td style={{ textAlign: "center", fontWeight: 700 }}>
                  {item.stationCountLabel}
                </td>
                <td style={{ textAlign: "center" }}>{item.trxCountLabel}</td>
                <td
                  style={{
                    textAlign: "right",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  {item.totalPriceLabel}
                </td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr
            style={{
              backgroundColor: "#f8fafc",
              borderTop: "2px solid #0f172a",
            }}
          >
            <td
              colSpan={2}
              style={{ textAlign: "right", fontWeight: 900, fontSize: "11px" }}
            >
              {draft.grandTotalLabel}
            </td>
            <td
              style={{ textAlign: "center", fontWeight: 900, fontSize: "11px" }}
            >
              {draft.grandTotalStationsLabel}
            </td>
            <td
              style={{ textAlign: "center", fontWeight: 900, fontSize: "11px" }}
            >
              {draft.grandTotalTrxLabel}
            </td>
            <td
              style={{
                textAlign: "right",
                fontWeight: 900,
                fontSize: "12px",
                color: "#0f172a",
              }}
            >
              {draft.grandTotalPriceLabel}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
