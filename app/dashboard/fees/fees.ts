// ─────────────────────────────────────────
// app/dashboard/fees/fees.ts
//
// What the fees pages share: how money, dates and percentages are shown, and
// the labels for categories, methods and statuses. Totals, balances and
// statuses come from the API; nothing here adds amounts up.
// ─────────────────────────────────────────

import { matchesPersonSearch } from "@/lib/Personname";

// ── Money ───────────────────────────────────────────────────────────────────

const CURRENCY_SYMBOLS: Record<FeesCurrency, string> = {
  NGN: "\u20A6",
  USD: "$",
};

/** "1250000" → "1,250,000" */
function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** An API amount ("45000.00") or a number, as a number for display maths
 * such as a progress bar's width. */
export function toAmount(value: Money | number | null | undefined): number {
  const amount = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

/** 1250000 → "₦1,250,000"; 1250.5 → "₦1,250.50". Kobo or cents only when
 * there are any. */
export function formatMoney(
  value: Money | number | null | undefined,
  currency: FeesCurrency = "NGN",
): string {
  const amount = toAmount(value);
  const [whole, fraction] = Math.abs(amount).toFixed(2).split(".");
  const digits = groupDigits(whole) + (fraction === "00" ? "" : `.${fraction}`);
  return `${amount < 0 ? "-" : ""}${CURRENCY_SYMBOLS[currency]}${digits}`;
}

/** True when an API amount is more than zero. */
export function isPositive(value: Money | null | undefined): boolean {
  return toAmount(value) > 0;
}

// ── Dates and percentages ───────────────────────────────────────────────────

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-02-12" or "2026-02-12T09:30:00Z" → "12 Feb 2026". Read from the
 * text, so no timezone shift. */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "—";
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Today's date on this device, as YYYY-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * A whole-number percentage. It never shows 100% until the whole amount is
 * there, and never shows 0% once something has been paid.
 */
export function percent(part: Money | number, whole: Money | number): number {
  const partAmount = toAmount(part);
  const wholeAmount = toAmount(whole);
  if (wholeAmount <= 0) return 0;
  const rounded = Math.round((partAmount / wholeAmount) * 100);
  if (partAmount < wholeAmount && rounded >= 100) return 99;
  if (partAmount > 0 && rounded === 0) return 1;
  return Math.min(100, rounded);
}

// ── Labels ──────────────────────────────────────────────────────────────────

export const PAYMENT_METHOD_LABELS: Record<
  PaymentMethod | PaymentSource,
  string
> = {
  cash: "Cash",
  transfer: "Bank transfer",
  pos: "POS",
  cheque: "Cheque",
  online: "Online",
  manual: "Recorded",
  bulk: "Marked as paid",
  integration: "Online platform",
};

/** The methods a payment can be recorded with. */
export const PAYMENT_METHODS: PaymentMethod[] = [
  "cash",
  "transfer",
  "pos",
  "cheque",
  "online",
];

/** How a payment was made, or how it was recorded when no method applies. */
export function paymentMethodLabel(
  method: PaymentMethod | "" | null,
  source: PaymentSource,
): string {
  return PAYMENT_METHOD_LABELS[method || source];
}

export const CATEGORY_LABELS: Record<FeeCategory, string> = {
  tuition: "Tuition",
  admission: "Admission & Registration",
  boarding: "Boarding & Hostel",
  feeding: "Feeding & Meals",
  transport: "Transport",
  books: "Books & Learning Materials",
  uniform: "Uniform & Clothing",
  examination: "School Examinations",
  external_examination: "External Examinations",
  development: "Development Levy",
  pta: "PTA Levy",
  ict: "ICT & Computer",
  laboratory: "Laboratory & Practicals",
  library: "Library",
  sports: "Sports",
  extracurricular: "Clubs & Extracurricular",
  excursion: "Excursions & Field Trips",
  medical: "Medical & Health",
  insurance: "Insurance",
  extra_lessons: "Extra Lessons & Coaching",
  maintenance: "Maintenance & Utilities",
  graduation: "Graduation & Ceremonies",
  other: "Other",
};

export const BOARDING_SCOPE_LABELS: Record<FeeBoardingScope, string> = {
  all: "All students",
  boarders: "Boarders only",
  day: "Day students only",
};

export const BILL_STATUS_LABELS: Record<BillStatus, string> = {
  unpaid: "Unpaid",
  partial: "Part-paid",
  paid: "Paid",
  credit: "In credit",
};

/** Kept for the status pill: a student's standing, counting arrears. */
export type FeeStatus = FeeStanding;

// ── Students ────────────────────────────────────────────────────────────────

const GENDER_LABELS: Record<string, string> = {
  M: "Male",
  F: "Female",
  O: "Other",
};

/** "M" → "Male", "F" → "Female"; empty when not recorded. */
export function genderLabel(gender: string | null | undefined): string {
  return gender ? (GENDER_LABELS[gender] ?? gender) : "";
}

// ── Classes ─────────────────────────────────────────────────────────────────

/** A class's short code, as the arms list shows it: "SS 2 SCI". */
export function armCode(arm: FeesArmBrief): string {
  return `${arm.section_abbr} ${arm.level_abbr} ${arm.abbr}`;
}

/** The same code for a class record from arm/list/ (e.g. filter choices). */
export function classArmCode(arm: ClassArm): string {
  return `${arm.level.section.abbr} ${arm.level.abbr} ${arm.abbr}`;
}

// ── Filtering loaded lists ──────────────────────────────────────────────────

/** True when a student matches a search by name or student ID. */
export function studentMatches(
  student: FeesStudentBrief,
  search: string,
): boolean {
  return matchesPersonSearch(student, search);
}
