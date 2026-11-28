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
// ─────────────────────────────────────────

import { useState, type FormEvent } from "react";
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
      label: `${bill.label}: everything owed (${formatMoney(bill.owed, currency)})`,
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
  onRecorded: (payment: PaymentRecord) => void;
  onCancel?: () => void;
}

export default function PaymentForm({
  studentId,
  currency,
  targets,
  defaultTarget = "auto",
  submitLabel = "Record payment",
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

  const amountValue = Number(amount);
  const canSubmit = amount !== "" && amountValue > 0 && !record.isPending;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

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
      { onSuccess: (response) => onRecorded(response.data) },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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

      <div className="flex justify-end gap-2">
        {onCancel && <FeesButton onClick={onCancel}>Cancel</FeesButton>}
        <FeesButton type="submit" tone="primary" disabled={!canSubmit}>
          {record.isPending ? "Recording…" : submitLabel}
        </FeesButton>
      </div>
    </form>
  );
}
