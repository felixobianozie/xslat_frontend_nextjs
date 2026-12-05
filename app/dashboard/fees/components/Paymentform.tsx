"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Paymentform.tsx
//
// Records one payment for one student. Used by the class page, the student's
// fee account and the counter.
//
// Where the money goes:
//   - "Oldest debt first" (the default) sends no allocations; the backend
//     fills the student's bills that owe, oldest term first.
//   - A bill (e.g. last term's arrears) takes no more than it owes.
//   - A single fee takes the amount given.
// Anything not needed stays with the student as unallocated money, to be
// placed later or refunded.
//
// With `offerPrint`, a "Record and print" button records the payment and asks
// for the receipt to be printed (onRecorded's `print` is true), so printing is
// a choice rather than a step every payment has to go through. It sits before
// the submit button, which stays the primary action.
// ─────────────────────────────────────────

import { useRef, useState, type FormEvent } from "react";
import { Printer } from "lucide-react";
import {
  formatMoney,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  todayIso,
} from "../fees";
import { useRecordPayment } from "../hooks/Usefees";
import { INPUT_CLASSES, PanelField } from "./Sidepanel";
import { FeesButton } from "./Feeslayout";

/** One place a payment can be put. `value` is "auto", "bill:<id>" or
 * "item:<id>". */
export interface PaymentTarget {
  value: string;
  label: string;
}

export const OLDEST_FIRST: PaymentTarget = {
  value: "auto",
  label: "Oldest debt first",
};

/** The places a payment can go, for a student's bills that owe and the fees
 * on them that owe. */
export function paymentTargets(
  bills: { id: string; label: string; owed: Money; items?: FeeLine[] }[],
  currency: FeesCurrency,
): PaymentTarget[] {
  const targets = [OLDEST_FIRST];
  for (const bill of bills) {
    if (Number(bill.owed) <= 0) continue;
    targets.push({
      value: `bill:${bill.id}`,
      label: `${bill.label}: Everything owed (${formatMoney(bill.owed, currency)})`,
    });
    for (const item of bill.items ?? []) {
      if (Number(item.owed) <= 0) continue;
      targets.push({
        value: `item:${item.id}`,
        label: `${bill.label}: ${item.fee.name} (${formatMoney(item.owed, currency)} owed)`,
      });
    }
  }
  return targets;
}

interface PaymentFormProps {
  studentId: string;
  currency: FeesCurrency;
  targets: PaymentTarget[];
  defaultTarget?: string;
  submitLabel?: string;
  /** Adds a "Record and print" button before the submit button. */
  offerPrint?: boolean;
  onRecorded: (payment: PaymentRecord, print: boolean) => void;
  onCancel?: () => void;
}

export default function PaymentForm({
  studentId,
  currency,
  targets,
  defaultTarget = "auto",
  submitLabel = "Record payment",
  offerPrint = false,
  onRecorded,
  onCancel,
}: PaymentFormProps) {
  const record = useRecordPayment();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [paidOn, setPaidOn] = useState(todayIso);
  const [target, setTarget] = useState(defaultTarget);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  // Which button sent the form, so the receipt prints only when asked. The
  // ref is read when the form is sent (the click sets it just before); the
  // state only decides which button shows the loading dots. Enter counts as
  // the button that records without printing.
  const printRef = useRef(false);
  const [printAfter, setPrintAfter] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function choose(print: boolean) {
    printRef.current = print;
    setPrintAfter(print);
  }

  // "Record and print" is a plain button, not a submit button. Pressing Enter
  // in a field sends the form through its first submit button, and that must
  // stay the button that records without printing. requestSubmit sends the
  // form the same way a submit button does, field checks included.
  function recordAndPrint() {
    choose(true);
    formRef.current?.requestSubmit();
  }

  const amountValue = Number(amount);
  const canSubmit = amount !== "" && amountValue > 0 && !record.isPending;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    const print = printRef.current;
    printRef.current = false;
    const [kind, id] = target.split(":");
    const allocations: PaymentAllocationInput[] | undefined =
      kind === "bill"
        ? [{ bill: id, amount: amountValue.toFixed(2) }]
        : kind === "item"
          ? [{ item: id, amount: amountValue.toFixed(2) }]
          : undefined;

    record.mutate(
      {
        student: studentId,
        amount: amountValue.toFixed(2),
        method,
        paid_on: paidOn,
        reference: reference.trim(),
        notes: notes.trim(),
        allocations,
      },
      { onSuccess: (response) => onRecorded(response.data, print) },
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <PanelField
        label={`Amount (${currency === "NGN" ? "₦" : "$"})`}
        htmlFor="payment-amount"
        hint={
          amountValue > 0
            ? `${formatMoney(amountValue, currency)}. Anything not owed is kept as unallocated money.`
            : undefined
        }
      >
        <input
          id="payment-amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className={INPUT_CLASSES}
          autoFocus
          required
        />
      </PanelField>

      <PanelField label="Put the money on" htmlFor="payment-target">
        <select
          id="payment-target"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          className={INPUT_CLASSES}
        >
          {targets.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </PanelField>

      <div className="grid gap-4 sm:grid-cols-2">
        <PanelField label="Method" htmlFor="payment-method">
          <select
            id="payment-method"
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
            className={INPUT_CLASSES}
          >
            {PAYMENT_METHODS.map((option) => (
              <option key={option} value={option}>
                {PAYMENT_METHOD_LABELS[option]}
              </option>
            ))}
          </select>
        </PanelField>
        <PanelField label="Paid on" htmlFor="payment-date">
          <input
            id="payment-date"
            type="date"
            max={todayIso()}
            value={paidOn}
            onChange={(event) => setPaidOn(event.target.value)}
            className={INPUT_CLASSES}
            required
          />
        </PanelField>
      </div>

      <PanelField
        label="Reference"
        htmlFor="payment-reference"
        hint="Bank, POS or cheque reference, if any."
      >
        <input
          id="payment-reference"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
          className={INPUT_CLASSES}
        />
      </PanelField>

      <PanelField label="Notes" htmlFor="payment-notes">
        <input
          id="payment-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={INPUT_CLASSES}
        />
      </PanelField>

      {record.error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {record.error.message}
        </p>
      )}

      {/* One line on every screen size, in this order: Cancel, Record and
          print, then the submit button, which is the primary action. With
          three buttons, `tight` trims their side padding on a phone so they
          fit side by side. */}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <FeesButton onClick={onCancel} tight={offerPrint}>
            Cancel
          </FeesButton>
        )}
        {offerPrint && (
          <FeesButton
            tone="plain"
            tight
            disabled={!canSubmit}
            loading={record.isPending && printAfter}
            onClick={recordAndPrint}
          >
            {/* The icon only decorates the label, so it is hidden on the
                narrowest phones (under 360px) to keep the three buttons on one
                line. */}
            <Printer size={14} className="hidden shrink-0 min-[360px]:block" />
            {/* Kept on one line so this button stays the height of the others. */}
            <span className="whitespace-nowrap">Record and print</span>
          </FeesButton>
        )}
        <FeesButton
          type="submit"
          tone="primary"
          tight={offerPrint}
          disabled={!canSubmit}
          loading={record.isPending && !printAfter}
          onClick={() => choose(false)}
        >
          {submitLabel}
        </FeesButton>
      </div>
    </form>
  );
}
