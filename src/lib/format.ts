/** Format tampilan bersama. Tanggal selalu dalam WIB, apa pun zona waktu server atau browser. */
type DateInput = string | number | Date;

const TIME_ZONE = "Asia/Jakarta";

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const timeFormat = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** 05 Des 2026 */
export const formatDate = (value: DateInput) => dateFormat.format(new Date(value));

/** 14.30 WIB */
export const formatTime = (value: DateInput) => `${timeFormat.format(new Date(value))} WIB`;

/** 05 Des 2026, 14.30 WIB */
export const formatDateTime = (value: DateInput) => `${formatDate(value)}, ${formatTime(value)}`;

/** 8.376.500 (tanpa "Rp") */
export const formatNumber = (value: number) => numberFormat.format(value);

export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: new Date(2024, i).toLocaleString("id-ID", { month: "long" }),
}));
