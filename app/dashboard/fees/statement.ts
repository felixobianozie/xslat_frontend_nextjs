// ─────────────────────────────────────────
// app/dashboard/fees/statement.ts
//
// How a student's fees account history is worded, shared by the account page
// and its printed statement, so both read the same way to someone with no
// accounting background.
//
// Every entry is one of:
//   - a school charge (a term's fees), which adds to what is owed;
//   - a payment, which takes away from what is owed;
//   - a refund (money given back), which adds to what is owed again;
//   - a credit move between the student's own terms, or a results waiver,
//     which leave the balance as it is.
// Voided entries are shown but never counted.
// ─────────────────────────────────────────

import { termDisplayName } from "@/lib/Termname";
import { formatMoney, PAYMENT_METHOD_LABELS, toAmount } from "./fees";

export type EntryKind = "charge" | "payment" | "refund" | "credit" | "waiver";

export interface EntryView {
  kind: EntryKind;
  /** Short badge text, e.g. "School charge". */
  badge: string;
  /** What happened, in plain words. */
  title: string;
  /** A second line that explains the entry or its effect. */
  detail: string;
  /** Amount that adds to what is owed (charges, refunds). */
  adds: Money | null;
  /** Amount that takes away from what is owed (payments). */
  reduces: Money | null;
  /** False for credit moves, waivers and voided entries. */
  changesBalance: boolean;
}

const BADGES: Record<EntryKind, string> = {
  charge: "School charge",
  payment: "Payment",
  refund: "Refund",
  credit: "Credit moved",
  waiver: "Results waiver",
};

/** "First Term · 2026/2027" */
export function termWithSession(term: FeesTermBrief): string {
  return `${termDisplayName(term.name)} · ${term.session}`;
}

/** How one history entry is shown. */
export function describeEntry(
  event: StatementEvent,
  currency: FeesCurrency,
): EntryView {
  const counted = !event.voided;
  const money = (value: Money | null) => formatMoney(value ?? "0", currency);

  switch (event.type) {
    case "charge":
      return {
        kind: "charge",
        badge: BADGES.charge,
        title: event.term
          ? `Fees for ${termWithSession(event.term)}`
          : event.description,
        detail: "Charged by the school for the term.",
        adds: event.amount,
        reduces: null,
        changesBalance: counted,
      };
    case "payment": {
      const title = event.method
        ? `Paid by ${PAYMENT_METHOD_LABELS[event.method]}`
        : event.source === "bulk"
          ? "Marked as paid by the school"
          : event.source === "integration"
            ? "Paid online"
            : "Paid";
      return {
        kind: "payment",
        badge: BADGES.payment,
        title,
        detail: `Receipt ${event.reference}`,
        adds: null,
        reduces: event.amount,
        changesBalance: counted,
      };
    }
    case "refund":
      return {
        kind: "refund",
        badge: BADGES.refund,
        title: "Money returned to the payer",
        detail: event.reason
          ? `Reason: ${event.reason}. It counts as owed again.`
          : "It counts as owed again.",
        adds: event.amount,
        reduces: null,
        changesBalance: counted,
      };
    case "credit_moved":
      return {
        kind: "credit",
        badge: BADGES.credit,
        title:
          event.from_term && event.to_term
            ? `${money(event.amount)} moved from ${termDisplayName(event.from_term.name)} to ${termDisplayName(event.to_term.name)}`
            : event.description,
        detail:
          "Moved between the student's own terms; the total is unchanged.",
        adds: null,
        reduces: null,
        changesBalance: false,
      };
    case "waiver":
      return {
        kind: "waiver",
        badge: BADGES.waiver,
        title: event.term
          ? `Results released for ${termWithSession(event.term)}`
          : event.description,
        detail: event.reason
          ? `${event.reason}. No money involved.`
          : "No money involved.",
        adds: null,
        reduces: null,
        changesBalance: false,
      };
  }
}

export interface BalanceWords {
  text: string;
  tone: "owed" | "credit" | "settled";
}

/** "₦10,000 owed", "₦5,000 in credit" or "Settled". */
export function balanceWords(
  balance: Money,
  currency: FeesCurrency,
): BalanceWords {
  const amount = toAmount(balance);
  if (amount > 0)
    return { text: `${formatMoney(amount, currency)} owed`, tone: "owed" };
  if (amount < 0) {
    return {
      text: `${formatMoney(-amount, currency)} in credit`,
      tone: "credit",
    };
  }
  return { text: "Settled", tone: "settled" };
}

/**
 * The opening balance row's date: the day before the student's first bill
 * (the earliest school charge), as YYYY-MM-DD; null when there is no bill.
 * Worked out on the date alone, so no timezone moves it a day.
 */
export function openingDate(statement: FeeStatement): string | null {
  const charges = statement.events
    .filter((event) => event.type === "charge")
    .map((event) => event.date.slice(0, 10))
    .sort();
  if (charges.length === 0) return null;
  const [year, month, day] = charges[0].split("-").map(Number);
  const before = new Date(Date.UTC(year, month - 1, day - 1));
  return before.toISOString().slice(0, 10);
}

export const STATEMENT_KEY =
  "Charges add to what is owed. Payments take away from it. Each row ends with where the account stands after that entry.";
