"use client";

import React, { useEffect, useRef, useState } from "react";
import { Printer, RotateCcw, Eye, Pencil, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EditableSummaryDraft } from "./ReportSummaryTable";
import { EditableRecapDraft } from "./MonthlyRecapPrint";

interface AutoResizeTextareaProps {
  value: string;
  onChange: (val: string) => void;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

function AutoResizeTextarea({
  value,
  onChange,
  className,
  style,
  ariaLabel,
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      style={{
        resize: "none",
        overflow: "hidden",
        width: "100%",
        background: "transparent",
        display: "block",
        ...style,
      }}
    />
  );
}

interface PrintPreviewEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "table" | "recap";
  summaryDraft: EditableSummaryDraft | null;
  onSummaryDraftChange: (draft: EditableSummaryDraft) => void;
  recapDraft: EditableRecapDraft | null;
  onRecapDraftChange: (draft: EditableRecapDraft) => void;
  onReset: () => void;
  onPrint: () => void;
  formatRupiah: (amount: number) => string;
}

export function PrintPreviewEditDialog({
  open,
  onOpenChange,
  mode,
  summaryDraft,
  onSummaryDraftChange,
  recapDraft,
  onRecapDraftChange,
  onReset,
  onPrint,
  formatRupiah,
}: PrintPreviewEditDialogProps) {
  const [isEditMode, setIsEditMode] = useState(true);

  const parseAmount = (str: string) => {
    const digits = str.replace(/[^0-9]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  };

  const handleRecalcSummaryTotal = () => {
    if (!summaryDraft) return;
    const sum = summaryDraft.rows.reduce((acc, r) => acc + parseAmount(r.nominal), 0);
    onSummaryDraftChange({
      ...summaryDraft,
      totalValue: `Rp ${formatRupiah(sum)}`,
    });
  };

  const handleRecalcRecapTotal = () => {
    if (!recapDraft) return;
    const totalPrice = recapDraft.rows.reduce(
      (acc, r) => acc + parseAmount(r.totalPriceLabel),
      0
    );
    const totalStations = recapDraft.rows.reduce(
      (acc, r) => acc + parseAmount(r.stationCountLabel),
      0
    );
    const totalTrx = recapDraft.rows.reduce(
      (acc, r) => acc + parseAmount(r.trxCountLabel),
      0
    );
    onRecapDraftChange({
      ...recapDraft,
      grandTotalStationsLabel: `${totalStations} stasiun`,
      grandTotalTrxLabel: `${totalTrx} transaksi`,
      grandTotalPriceLabel: `Rp ${formatRupiah(totalPrice)}`,
    });
  };

  const updateSummaryRow = (
    idx: number,
    field: keyof EditableSummaryDraft["rows"][number],
    value: string
  ) => {
    if (!summaryDraft) return;
    const nextRows = summaryDraft.rows.map((r, i) =>
      i === idx ? { ...r, [field]: value } : r
    );
    onSummaryDraftChange({ ...summaryDraft, rows: nextRows });
  };

  const updateRecapRow = (
    idx: number,
    field: keyof EditableRecapDraft["rows"][number],
    value: string
  ) => {
    if (!recapDraft) return;
    const nextRows = recapDraft.rows.map((r, i) =>
      i === idx ? { ...r, [field]: value } : r
    );
    onRecapDraftChange({ ...recapDraft, rows: nextRows });
  };

  const editCellClass =
    "rounded-sm px-0.5 transition-colors hover:bg-blue-50/80 focus:bg-blue-50 focus:outline-none focus:ring-1 focus:ring-blue-400";

  // Match print density tiers for accurate 1-page A4 portrait preview
  const summaryRowCount = summaryDraft?.rows.length || 0;
  const summaryStyleTier =
    summaryRowCount > 38
      ? { thFont: "7px", tdFont: "7px", pad: "1.8px 3px", thPad: "2px 3px", lineHeight: 1.12, tfootFont: "8px", tfootPad: "3px 3px", headerMb: "6px" }
      : summaryRowCount > 25
      ? { thFont: "7.5px", tdFont: "7.8px", pad: "2.5px 4px", thPad: "3px 4px", lineHeight: 1.18, tfootFont: "8.5px", tfootPad: "4px 4px", headerMb: "8px" }
      : { thFont: "8px", tdFont: "8.5px", pad: "3.5px 5px", thPad: "4px 5px", lineHeight: 1.25, tfootFont: "9.5px", tfootPad: "5px 5px", headerMb: "12px" };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[960px] sm:max-w-[960px] w-[96vw] h-[94vh] flex flex-col p-0 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden no-print">
        {/* Top Toolbar */}
        <DialogHeader className="px-6 py-4 border-b border-slate-200 bg-white flex-shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pr-8">
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Preview &amp; Edit Cetak A4 Portrait
              </DialogTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEditMode
                  ? "Klik teks mana saja di kertas A4 untuk memperbaiki typo sebelum cetak atau simpan PDF."
                  : "Mode preview bersih — tampilan sama dengan hasil cetak PDF A4 Portrait."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditMode((prev) => !prev)}
              >
                {isEditMode ? (
                  <>
                    <Eye className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    Preview Bersih
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    Mode Edit
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={mode === "table" ? handleRecalcSummaryTotal : handleRecalcRecapTotal}
                title="Hitung ulang total dari nominal baris yang sudah diedit"
              >
                <Calculator className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Hitung Ulang Total
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onReset}
                className="hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={onPrint}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Cetak / Simpan PDF
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Scrollable A4 Portrait Desk Canvas */}
        <div className="flex-1 overflow-auto bg-slate-200/80 p-4 sm:p-6 flex justify-center items-start">
          <div
            className="bg-white shadow-2xl border border-slate-300 text-slate-900 flex-shrink-0"
            style={{
              width: "210mm",
              minHeight: "297mm",
              padding: "10mm",
              boxSizing: "border-box",
              fontFamily: "'Segoe UI', Arial, sans-serif",
            }}
          >
            {/* MODE 1: ReportSummaryTable A4 Portrait */}
            {mode === "table" && summaryDraft && (
              <div>
                <div
                  style={{
                    textAlign: "center",
                    marginBottom: summaryStyleTier.headerMb,
                  }}
                >
                  {isEditMode ? (
                    <>
                      <input
                        type="text"
                        aria-label="Judul Laporan"
                        value={summaryDraft.title}
                        onChange={(e) =>
                          onSummaryDraftChange({ ...summaryDraft, title: e.target.value })
                        }
                        className={`w-full text-center bg-transparent ${editCellClass}`}
                        style={{
                          fontSize: "14px",
                          fontWeight: 800,
                          letterSpacing: "0.04em",
                        }}
                      />
                      <input
                        type="text"
                        aria-label="Periode Laporan"
                        value={summaryDraft.subtitle}
                        onChange={(e) =>
                          onSummaryDraftChange({ ...summaryDraft, subtitle: e.target.value })
                        }
                        className={`w-full text-center bg-transparent ${editCellClass}`}
                        style={{
                          fontSize: "11px",
                          color: "#475569",
                          marginTop: "3px",
                          fontWeight: 600,
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <h2
                        style={{
                          fontSize: "14px",
                          fontWeight: 800,
                          margin: 0,
                          letterSpacing: "0.04em",
                        }}
                      >
                        {summaryDraft.title}
                      </h2>
                      <p
                        style={{
                          fontSize: "11px",
                          color: "#475569",
                          marginTop: "3px",
                          marginBottom: 0,
                          fontWeight: 600,
                        }}
                      >
                        {summaryDraft.subtitle}
                      </p>
                    </>
                  )}
                </div>

                <table
                  style={{
                    width: "100%",
                    tableLayout: "fixed",
                    borderCollapse: "collapse",
                    fontFamily: "'Segoe UI', Arial, sans-serif",
                  }}
                >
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
                      {[
                        { label: "No", align: "center" as const },
                        { label: "ID Stasiun", align: "left" as const },
                        { label: "Provinsi", align: "left" as const },
                        { label: "Lokasi Detail", align: "left" as const },
                        { label: summaryDraft.idColumnLabel, align: "left" as const },
                        { label: "Nominal (Rp)", align: "right" as const },
                        { label: "Keterangan", align: "left" as const },
                      ].map((col) => (
                        <th
                          key={col.label}
                          style={{
                            border: "1px solid #475569",
                            padding: summaryStyleTier.thPad,
                            textAlign: col.align,
                            fontWeight: 800,
                            fontSize: summaryStyleTier.thFont,
                            textTransform: "uppercase",
                            letterSpacing: "0.02em",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summaryDraft.rows.map((row, idx) => (
                      <tr key={row.id}>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            textAlign: "center",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`ID Stasiun baris ${idx + 1}`}
                              value={row.nama_stasiun}
                              onChange={(e) =>
                                updateSummaryRow(idx, "nama_stasiun", e.target.value)
                              }
                              className={`w-full bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit", fontWeight: 600 }}
                            />
                          ) : (
                            row.nama_stasiun
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            wordWrap: "break-word",
                          }}
                        >
                          {isEditMode ? (
                            <AutoResizeTextarea
                              ariaLabel={`Provinsi baris ${idx + 1}`}
                              value={row.provinsi}
                              onChange={(val) => updateSummaryRow(idx, "provinsi", val)}
                              className={editCellClass}
                              style={{
                                fontSize: "inherit",
                                lineHeight: summaryStyleTier.lineHeight,
                              }}
                            />
                          ) : (
                            row.provinsi
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            wordWrap: "break-word",
                          }}
                        >
                          {isEditMode ? (
                            <AutoResizeTextarea
                              ariaLabel={`Lokasi Detail baris ${idx + 1}`}
                              value={row.lokasi_detail}
                              onChange={(val) => updateSummaryRow(idx, "lokasi_detail", val)}
                              className={editCellClass}
                              style={{
                                fontSize: "inherit",
                                lineHeight: summaryStyleTier.lineHeight,
                              }}
                            />
                          ) : (
                            row.lokasi_detail
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`ID Pelanggan baris ${idx + 1}`}
                              value={row.id_customer}
                              onChange={(e) =>
                                updateSummaryRow(idx, "id_customer", e.target.value)
                              }
                              className={`w-full bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit" }}
                            />
                          ) : (
                            row.id_customer
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`Nominal baris ${idx + 1}`}
                              value={row.nominal}
                              onChange={(e) =>
                                updateSummaryRow(idx, "nominal", e.target.value)
                              }
                              className={`w-full text-right bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit" }}
                            />
                          ) : (
                            row.nominal
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: summaryStyleTier.pad,
                            fontSize: summaryStyleTier.tdFont,
                            lineHeight: summaryStyleTier.lineHeight,
                            wordWrap: "break-word",
                          }}
                        >
                          {isEditMode ? (
                            <AutoResizeTextarea
                              ariaLabel={`Keterangan baris ${idx + 1}`}
                              value={row.keterangan}
                              onChange={(val) => updateSummaryRow(idx, "keterangan", val)}
                              className={editCellClass}
                              style={{
                                fontSize: "inherit",
                                lineHeight: summaryStyleTier.lineHeight,
                              }}
                            />
                          ) : (
                            row.keterangan
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #334155",
                          padding: summaryStyleTier.tfootPad,
                          fontSize: summaryStyleTier.tfootFont,
                          textAlign: "right",
                          fontWeight: 800,
                        }}
                      >
                        {isEditMode ? (
                          <input
                            type="text"
                            aria-label="Label Total"
                            value={summaryDraft.totalLabel}
                            onChange={(e) =>
                              onSummaryDraftChange({
                                ...summaryDraft,
                                totalLabel: e.target.value,
                              })
                            }
                            className={`w-full text-right bg-transparent ${editCellClass}`}
                            style={{ fontSize: "inherit", fontWeight: 800 }}
                          />
                        ) : (
                          summaryDraft.totalLabel
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #334155",
                          padding: summaryStyleTier.tfootPad,
                          fontSize: summaryStyleTier.tfootFont,
                          textAlign: "right",
                          fontWeight: 800,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {isEditMode ? (
                          <input
                            type="text"
                            aria-label="Nilai Total"
                            value={summaryDraft.totalValue}
                            onChange={(e) =>
                              onSummaryDraftChange({
                                ...summaryDraft,
                                totalValue: e.target.value,
                              })
                            }
                            className={`w-full text-right bg-transparent ${editCellClass}`}
                            style={{ fontSize: "inherit", fontWeight: 800 }}
                          />
                        ) : (
                          summaryDraft.totalValue
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #334155",
                          padding: summaryStyleTier.tfootPad,
                        }}
                      />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {/* MODE 2: MonthlyRecapPrint A4 Portrait */}
            {mode === "recap" && recapDraft && (
              <div>
                <div style={{ width: "100%", marginBottom: "18px" }}>
                  <img
                    src="/kop-surat.jpg"
                    alt="Kop Surat"
                    style={{
                      width: "100%",
                      height: "auto",
                      display: "block",
                      margin: 0,
                    }}
                  />
                </div>

                <div style={{ textAlign: "center", marginBottom: "20px" }}>
                  {isEditMode ? (
                    <>
                      <input
                        type="text"
                        aria-label="Judul Rekapan"
                        value={recapDraft.title}
                        onChange={(e) =>
                          onRecapDraftChange({ ...recapDraft, title: e.target.value })
                        }
                        className={`w-full text-center bg-transparent uppercase ${editCellClass}`}
                        style={{
                          fontSize: "16px",
                          fontWeight: 900,
                          letterSpacing: "0.05em",
                          color: "#0f172a",
                          marginBottom: "6px",
                        }}
                      />
                      <input
                        type="text"
                        aria-label="Sub Judul Periode"
                        value={recapDraft.subtitle}
                        onChange={(e) =>
                          onRecapDraftChange({ ...recapDraft, subtitle: e.target.value })
                        }
                        className={`w-full text-center bg-transparent ${editCellClass}`}
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "#334155",
                        }}
                      />
                    </>
                  ) : (
                    <>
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
                        {recapDraft.title}
                      </h1>
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: "#334155",
                          margin: 0,
                        }}
                      >
                        {recapDraft.subtitle}
                      </p>
                    </>
                  )}
                </div>

                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginBottom: "16px",
                    fontSize: "10px",
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: "#f1f5f9" }}>
                      <th
                        style={{
                          width: "40px",
                          textAlign: "center",
                          border: "1px solid #475569",
                          padding: "6px 8px",
                          fontWeight: 800,
                          fontSize: "9px",
                          textTransform: "uppercase",
                        }}
                      >
                        No
                      </th>
                      <th
                        style={{
                          textAlign: "left",
                          border: "1px solid #475569",
                          padding: "6px 8px",
                          fontWeight: 800,
                          fontSize: "9px",
                          textTransform: "uppercase",
                        }}
                      >
                        Periode Bulan
                      </th>
                      <th
                        style={{
                          textAlign: "center",
                          border: "1px solid #475569",
                          padding: "6px 8px",
                          fontWeight: 800,
                          fontSize: "9px",
                          textTransform: "uppercase",
                        }}
                      >
                        Total Stasiun
                      </th>
                      <th
                        style={{
                          textAlign: "center",
                          border: "1px solid #475569",
                          padding: "6px 8px",
                          fontWeight: 800,
                          fontSize: "9px",
                          textTransform: "uppercase",
                        }}
                      >
                        Total Transaksi
                      </th>
                      <th
                        style={{
                          textAlign: "right",
                          border: "1px solid #475569",
                          padding: "6px 8px",
                          fontWeight: 800,
                          fontSize: "9px",
                          textTransform: "uppercase",
                        }}
                      >
                        Total Harga Pembelian (Rp)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recapDraft.rows.map((item, idx) => (
                      <tr key={item.yearMonth}>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: "5px 8px",
                            textAlign: "center",
                            fontWeight: 700,
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: "5px 8px",
                            fontWeight: 800,
                            color: "#1e293b",
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`Periode Bulan baris ${idx + 1}`}
                              value={item.monthLabel}
                              onChange={(e) =>
                                updateRecapRow(idx, "monthLabel", e.target.value)
                              }
                              className={`w-full bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit", fontWeight: 800 }}
                            />
                          ) : (
                            item.monthLabel
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: "5px 8px",
                            textAlign: "center",
                            fontWeight: 700,
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`Total Stasiun baris ${idx + 1}`}
                              value={item.stationCountLabel}
                              onChange={(e) =>
                                updateRecapRow(idx, "stationCountLabel", e.target.value)
                              }
                              className={`w-full text-center bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit", fontWeight: 700 }}
                            />
                          ) : (
                            item.stationCountLabel
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: "5px 8px",
                            textAlign: "center",
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`Total Transaksi baris ${idx + 1}`}
                              value={item.trxCountLabel}
                              onChange={(e) =>
                                updateRecapRow(idx, "trxCountLabel", e.target.value)
                              }
                              className={`w-full text-center bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit" }}
                            />
                          ) : (
                            item.trxCountLabel
                          )}
                        </td>
                        <td
                          style={{
                            border: "1px solid #94a3b8",
                            padding: "5px 8px",
                            textAlign: "right",
                            fontWeight: 800,
                            color: "#0f172a",
                          }}
                        >
                          {isEditMode ? (
                            <input
                              type="text"
                              aria-label={`Total Harga baris ${idx + 1}`}
                              value={item.totalPriceLabel}
                              onChange={(e) =>
                                updateRecapRow(idx, "totalPriceLabel", e.target.value)
                              }
                              className={`w-full text-right bg-transparent ${editCellClass}`}
                              style={{ fontSize: "inherit", fontWeight: 800 }}
                            />
                          ) : (
                            item.totalPriceLabel
                          )}
                        </td>
                      </tr>
                    ))}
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
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #0f172a",
                          padding: "8px",
                          textAlign: "right",
                          fontWeight: 900,
                          fontSize: "11px",
                        }}
                      >
                        {isEditMode ? (
                          <input
                            type="text"
                            aria-label="Label Grand Total"
                            value={recapDraft.grandTotalLabel}
                            onChange={(e) =>
                              onRecapDraftChange({
                                ...recapDraft,
                                grandTotalLabel: e.target.value,
                              })
                            }
                            className={`w-full text-right bg-transparent ${editCellClass}`}
                            style={{ fontSize: "inherit", fontWeight: 900 }}
                          />
                        ) : (
                          recapDraft.grandTotalLabel
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #0f172a",
                          padding: "8px",
                          textAlign: "center",
                          fontWeight: 900,
                          fontSize: "11px",
                        }}
                      >
                        {isEditMode ? (
                          <input
                            type="text"
                            aria-label="Grand Total Stasiun"
                            value={recapDraft.grandTotalStationsLabel}
                            onChange={(e) =>
                              onRecapDraftChange({
                                ...recapDraft,
                                grandTotalStationsLabel: e.target.value,
                              })
                            }
                            className={`w-full text-center bg-transparent ${editCellClass}`}
                            style={{ fontSize: "inherit", fontWeight: 900 }}
                          />
                        ) : (
                          recapDraft.grandTotalStationsLabel
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #0f172a",
                          padding: "8px",
                          textAlign: "center",
                          fontWeight: 900,
                          fontSize: "11px",
                        }}
                      >
                        {isEditMode ? (
                          <input
                            type="text"
                            aria-label="Grand Total Transaksi"
                            value={recapDraft.grandTotalTrxLabel}
                            onChange={(e) =>
                              onRecapDraftChange({
                                ...recapDraft,
                                grandTotalTrxLabel: e.target.value,
                              })
                            }
                            className={`w-full text-center bg-transparent ${editCellClass}`}
                            style={{ fontSize: "inherit", fontWeight: 900 }}
                          />
                        ) : (
                          recapDraft.grandTotalTrxLabel
                        )}
                      </td>
                      <td
                        style={{
                          border: "1px solid #94a3b8",
                          borderTop: "2px solid #0f172a",
                          padding: "8px",
                          textAlign: "right",
                          fontWeight: 900,
                          fontSize: "12px",
                          color: "#0f172a",
                        }}
                      >
                        {isEditMode ? (
                          <input
                            type="text"
                            aria-label="Grand Total Harga"
                            value={recapDraft.grandTotalPriceLabel}
                            onChange={(e) =>
                              onRecapDraftChange({
                                ...recapDraft,
                                grandTotalPriceLabel: e.target.value,
                              })
                            }
                            className={`w-full text-right bg-transparent ${editCellClass}`}
                            style={{ fontSize: "inherit", fontWeight: 900 }}
                          />
                        ) : (
                          recapDraft.grandTotalPriceLabel
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
