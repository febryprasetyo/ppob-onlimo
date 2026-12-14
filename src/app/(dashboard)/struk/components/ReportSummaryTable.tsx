import React from "react";

interface TrxData {
  ref_id: string;
  nama_stasiun: string;
  meter_number?: string;
  phone_number?: string;
  sku: string;
  price: number;
  status: string;
  token_sn?: string;
  created_at: string;
  provinsi?: string;
  kabupaten?: string;
  detail_lokasi?: string;
  keterangan?: string;
  asset_id: number;
}

export interface EditableSummaryRow {
  id: string;
  nama_stasiun: string;
  provinsi: string;
  lokasi_detail: string;
  id_customer: string;
  nominal: string;
  keterangan: string;
}

export interface EditableSummaryDraft {
  title: string;
  subtitle: string;
  idColumnLabel: string;
  totalLabel: string;
  totalValue: string;
  rows: EditableSummaryRow[];
}

export function formatLokasiDetail(detailLokasi?: string, kabupaten?: string): string {
  const parts = [detailLokasi?.trim(), kabupaten?.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "-";
}

export function buildSummaryDraft(params: {
  filteredData: TrxData[];
  activeTab: "pln" | "orbit";
  reportMonthLabel: string;
  formatRupiah: (amount: number) => string;
  computeReceiptDetails: (trx: TrxData) => { totalBayar: number };
}): EditableSummaryDraft {
  const { filteredData, activeTab, reportMonthLabel, formatRupiah, computeReceiptDetails } = params;
  const totalAmount = filteredData.reduce(
    (sum, t) => sum + (t.price > 0 ? computeReceiptDetails(t).totalBayar : 0),
    0
  );

  return {
    title: `LAPORAN TRANSAKSI ${activeTab === "pln" ? "LISTRIK PRABAYAR" : "PAKET DATA ORBIT"}`,
    subtitle: `Periode: ${reportMonthLabel}`,
    idColumnLabel: activeTab === "pln" ? "ID Pelanggan" : "No HP Orbit",
    totalLabel: "TOTAL",
    totalValue: `Rp ${formatRupiah(totalAmount)}`,
    rows: filteredData.map((trx) => ({
      id: trx.ref_id,
      nama_stasiun: trx.nama_stasiun,
      provinsi: trx.provinsi || "-",
      lokasi_detail: formatLokasiDetail(trx.detail_lokasi, trx.kabupaten),
      id_customer: trx.meter_number || trx.phone_number || "-",
      nominal: trx.price > 0 ? formatRupiah(computeReceiptDetails(trx).totalBayar) : "-",
      keterangan: trx.keterangan || "-",
    })),
  };
}

interface ReportSummaryTableProps {
  filteredData: TrxData[];
  activeTab: "pln" | "orbit";
  reportMonthLabel: string;
  formatRupiah: (amount: number) => string;
  computeReceiptDetails: (trx: TrxData) => {
    totalBayar: number;
  };
  editedDraft?: EditableSummaryDraft | null;
}

export function ReportSummaryTable({
  filteredData,
  activeTab,
  reportMonthLabel,
  formatRupiah,
  computeReceiptDetails,
  editedDraft,
}: ReportSummaryTableProps) {
  const draft =
    editedDraft ||
    buildSummaryDraft({
      filteredData,
      activeTab,
      reportMonthLabel,
      formatRupiah,
      computeReceiptDetails,
    });

  const densityClass =
    draft.rows.length > 38
      ? "summary-density-ultra"
      : draft.rows.length > 25
      ? "summary-density-compact"
      : "summary-density-normal";

  return (
    <div className={`report-page report-summary-page ${densityClass}`}>
      <div className="report-summary-header" style={{ textAlign: "center", marginBottom: "12px" }}>
        <h2 style={{ fontSize: "14px", fontWeight: 800, margin: 0, letterSpacing: "0.04em" }}>
          {draft.title}
        </h2>
        <p style={{ fontSize: "11px", color: "#475569", marginTop: "3px", marginBottom: 0, fontWeight: 600 }}>
          {draft.subtitle}
        </p>
      </div>

      <table className="report-summary-table report-summary-portrait-table">
        <colgroup>
          <col style={{ width: "4%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "30%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "18%" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={{ textAlign: "center" }}>No</th>
            <th>ID Stasiun</th>
            <th>Provinsi</th>
            <th>Lokasi Detail</th>
            <th>{draft.idColumnLabel}</th>
            <th style={{ textAlign: "right" }}>Nominal (Rp)</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {draft.rows.map((row, idx) => (
            <tr key={row.id}>
              <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>{idx + 1}</td>
              <td style={{ whiteSpace: "nowrap", fontWeight: 600 }}>{row.nama_stasiun}</td>
              <td>{row.provinsi}</td>
              <td>{row.lokasi_detail}</td>
              <td style={{ whiteSpace: "nowrap" }}>{row.id_customer}</td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{row.nominal}</td>
              <td>{row.keterangan}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5} style={{ textAlign: "right", fontWeight: 800 }}>
              {draft.totalLabel}
            </td>
            <td style={{ textAlign: "right", fontWeight: 800, whiteSpace: "nowrap" }}>
              {draft.totalValue}
            </td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
