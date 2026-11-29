"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/student/components/Refundpanel.tsx
//
// Gives money back to the payer: from a bill's credit, or from a payment's
// money not yet on any fee. The amount starts at all that is available.
// ─────────────────────────────────────────

import { useState } from "react";
import { toast } from "react-toastify";
import SidePanel, {
  INPUT_CLASSES,
  PanelField,
} from "../../components/Sidepanel";
import { FeesButton } from "../../components/Feeslayout";
import {
  formatMoney,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  todayIso,
  toAmount,
} from "../../fees";
import { useRecordRefund } from "../../hooks/Usefees";
import { termDisplayName } from "@/lib/Termname";

interface RefundPanelProps {
  bills: StatementBill[];
  payments: PaymentRecord[];
  currency: FeesCurrency;
  onClose: () => void;
}

export default function RefundPanel({
  bills,
  payments,
  currency,
  onClose,
}: RefundPanelProps) {
  const refund = useRecordRefund();
  const sources = [
    ...bills
      .filter((bill) => toAmount(bill.credit) > 0)
      .map((bill) => ({
        value: `bill:${bill.id}`,
        available: bill.credit,
        label: `${termDisplayName(bill.term.name)}, ${bill.term.session} credit (${formatMoney(bill.credit, currency)})`,
      })),
    ...payments
      .filter((payment) => !payment.voided && toAmount(payment.unallocated) > 0)
      .map((payment) => ({
        value: `payment:${payment.id}`,
        available: payment.unallocated,
        label: `${payment.receipt_number}: not yet on a fee (${formatMoney(payment.unallocated, currency)})`,
      })),
  ];
  const [source, setSource] = useState(sources[0]?.value ?? "");
  const [amount, setAmount] = useState(sources[0]?.available ?? "");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [refundedOn, setRefundedOn] = useState(todayIso);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");

  function save() {
    const [kind, id] = source.split(":");
    refund.mutate(
      {
        ...(kind === "bill" ? { bill: id } : { payment: id }),
        amount: Number(amount).toFixed(2),
        method,
        refunded_on: refundedOn,
        reason: reason.trim(),
        reference: reference.trim(),
      },
      {
        onSuccess: () => {
          toast.success("Refund recorded.");
          onClose();
        },
      },
    );
  }

  return (
    <SidePanel
      title="Record a refund"
      placement="centre"
      onClose={onClose}
      footer={
        <FeesButton
          tone="primary"
          onClick={save}
          disabled={
            !source || Number(amount) <= 0 || !reason.trim() || refund.isPending
          }
        >
          Record refund
        </FeesButton>
      }
    >
      {sources.length === 0 ? (
        <p className="text-sm text-slate-500">
          There is nothing to refund: no bill has credit and no payment has
          money left over.
        </p>
      ) : (
        <div className="space-y-4">
          <PanelField label="Refund from" htmlFor="refund-source">
            <select
              id="refund-source"
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setAmount(
                  sources.find((option) => option.value === event.target.value)
                    ?.available ?? "",
                );
              }}
              className={INPUT_CLASSES}
            >
              {sources.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </PanelField>
          <div className="grid gap-4 sm:grid-cols-2">
            <PanelField label="Amount" htmlFor="refund-amount">
              <input
                id="refund-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className={INPUT_CLASSES}
              />
            </PanelField>
            <PanelField label="Refunded on" htmlFor="refund-date">
              <input
                id="refund-date"
                type="date"
                max={todayIso()}
                value={refundedOn}
                onChange={(event) => setRefundedOn(event.target.value)}
                className={INPUT_CLASSES}
              />
            </PanelField>
          </div>
          <PanelField label="Paid back by" htmlFor="refund-method">
            <select
              id="refund-method"
              value={method}
              onChange={(event) =>
                setMethod(event.target.value as PaymentMethod)
              }
              className={INPUT_CLASSES}
            >
              {PAYMENT_METHODS.map((option) => (
                <option key={option} value={option}>
                  {PAYMENT_METHOD_LABELS[option]}
                </option>
              ))}
            </select>
          </PanelField>
          <PanelField label="Reason" htmlFor="refund-reason">
            <input
              id="refund-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Overpaid"
              className={INPUT_CLASSES}
            />
          </PanelField>
          <PanelField label="Reference" htmlFor="refund-reference">
            <input
              id="refund-reference"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              className={INPUT_CLASSES}
            />
          </PanelField>
          {refund.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {refund.error.message}
            </p>
          )}
        </div>
      )}
    </SidePanel>
  );
}
