export type DueState =
  | "PAID_THIS_MONTH"
  | "OVERDUE"
  | "DUE_SOON"
  | "ON_TRACK"
  | "NO_SCHEDULE";

export type MonthlyTrxStatus = "SUCCESS" | "PENDING" | "FAILED" | null;

/**
 * Rounds a provider price up to the nearest thousand (minimum 0).
 */
export function roundUpToThousand(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  return Math.ceil(price / 1000) * 1000;
}

/**
 * Formats an invoice item description for a recurring service target.
 */
export function formatRecurringInvoiceDescription(
  category: string | null | undefined,
  namaLokasi: string
): string {
  const lokasi = namaLokasi.trim();
  const cat = (category ?? "").trim();
  if (!cat || cat.toLowerCase().includes("data")) {
    return `Paket Data - ${lokasi}`;
  }
  return `${cat} - ${lokasi}`;
}

/**
 * Computes current-month transaction status and due state for a recurring target.
 */
export function computeMonthlyStatus(
  lastTrxStatus: string | null | undefined,
  lastTrxAt: string | Date | null | undefined,
  billingDay: number | null | undefined,
  now?: Date
): {
  monthly_status: MonthlyTrxStatus;
  due_state: DueState;
  effective_billing_day: number | null;
} {
  const refNow = now ?? new Date();
  const effective_billing_day =
    billingDay !== null &&
    billingDay !== undefined &&
    Number.isInteger(billingDay) &&
    billingDay >= 1 &&
    billingDay <= 31
      ? billingDay
      : null;

  let monthly_status: MonthlyTrxStatus = null;
  if (lastTrxAt && lastTrxStatus) {
    const trxDate = lastTrxAt instanceof Date ? lastTrxAt : new Date(lastTrxAt);
    if (
      !Number.isNaN(trxDate.getTime()) &&
      trxDate.getFullYear() === refNow.getFullYear() &&
      trxDate.getMonth() === refNow.getMonth()
    ) {
      const normalized = String(lastTrxStatus).toUpperCase().trim();
      if (normalized === "SUCCESS" || normalized === "PENDING" || normalized === "FAILED") {
        monthly_status = normalized;
      }
    }
  }

  let due_state: DueState;
  if (monthly_status === "SUCCESS") {
    due_state = "PAID_THIS_MONTH";
  } else if (effective_billing_day === null) {
    due_state = "NO_SCHEDULE";
  } else {
    const today = refNow.getDate();
    if (today > effective_billing_day) {
      due_state = "OVERDUE";
    } else if (effective_billing_day - today <= 3) {
      due_state = "DUE_SOON";
    } else {
      due_state = "ON_TRACK";
    }
  }

  return {
    monthly_status,
    due_state,
    effective_billing_day,
  };
}

/**
 * Normalizes a phone/customer number by stripping non-digit characters (spaces, dashes, etc.).
 */
export function normalizePhoneNumber(input: string): string {
  return String(input ?? "").replace(/\D/g, "");
}

/**
 * Validates a normalized customer number (8 to 20 digits).
 */
export function isValidCustomerNo(input: string): boolean {
  return typeof input === "string" && /^\d{8,20}$/.test(input);
}

/**
 * Validates an optional billing day (null/undefined or integer 1..31).
 */
export function isValidBillingDay(val: unknown): boolean {
  return (
    val === null ||
    val === undefined ||
    (Number.isInteger(val) && (val as number) >= 1 && (val as number) <= 31)
  );
}

/**
 * Validates a Digiflazz SKU format (2..60 alphanumeric, underscore, or hyphen).
 */
export function isValidSku(sku: unknown): boolean {
  return typeof sku === "string" && /^[A-Za-z0-9_-]{2,60}$/.test(sku.trim());
}

/**
 * Maps Digiflazz RC / status text into normalized transaction status.
 */
export function parseDigiflazzStatus(data: {
  rc?: unknown;
  status?: unknown;
}): "SUCCESS" | "PENDING" | "FAILED" {
  const rc = String(data?.rc ?? "").trim();
  const statusStr = String(data?.status ?? "").toLowerCase().trim();

  if (
    rc === "00" ||
    statusStr === "sukses" ||
    statusStr === "success" ||
    statusStr === "berhasil"
  ) {
    return "SUCCESS";
  }
  if (rc === "03" || statusStr === "pending" || statusStr === "proses") {
    return "PENDING";
  }
  if (
    rc ||
    statusStr === "gagal" ||
    statusStr === "batal" ||
    statusStr === "failed" ||
    statusStr === "fail"
  ) {
    return "FAILED";
  }
  return "PENDING";
}

/**
 * Indonesian mobile prefixes → Digiflazz brand names (upper-case).
 * Returns [] when the number doesn't match a known prefix.
 */
const PROVIDER_PREFIXES: Array<{ brands: string[]; prefixes: string[] }> = [
  { brands: ["TELKOMSEL"], prefixes: ["0811", "0812", "0813", "0821", "0822", "0823", "0852", "0853"] },
  { brands: ["TELKOMSEL", "BY.U"], prefixes: ["0851"] },
  { brands: ["INDOSAT"], prefixes: ["0814", "0815", "0816", "0855", "0856", "0857", "0858"] },
  { brands: ["XL"], prefixes: ["0817", "0818", "0819", "0859", "0877", "0878"] },
  { brands: ["AXIS"], prefixes: ["0831", "0832", "0833", "0838"] },
  { brands: ["TRI"], prefixes: ["0895", "0896", "0897", "0898", "0899"] },
  { brands: ["SMARTFREN"], prefixes: ["0881", "0882", "0883", "0884", "0885", "0886", "0887", "0888", "0889"] },
];

export function detectProviderBrands(customerNo: string | null | undefined): string[] {
  let n = normalizePhoneNumber(customerNo || "");
  if (n.startsWith("62")) n = "0" + n.slice(2);
  else if (n.startsWith("8")) n = "0" + n;
  const prefix = n.slice(0, 4);
  return PROVIDER_PREFIXES.find((p) => p.prefixes.includes(prefix))?.brands ?? [];
}

/** True when a product is a data package (Digiflazz category "Data"). */
export function isDataProduct(category: string | null | undefined): boolean {
  return (category || "").trim().toLowerCase() === "data";
}
