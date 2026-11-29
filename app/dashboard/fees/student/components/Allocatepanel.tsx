"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/student/components/Allocatepanel.tsx
//
// Puts a payment's unallocated money on one of the student's bills that owe.
// The amount starts at the most that can go there.
// ─────────────────────────────────────────

import { useState } from "react";
import { toast } from "react-toastify";
import SidePanel, {
  INPUT_CLASSES,
  PanelField,
} from "../../components/Sidepanel";
import { FeesButton } from "../../components/Feeslayout";
import { termDisplayName } from "@/lib/Termname";
import { formatMoney, toAmount } from "../../fees";
import { useUpdatePayment } from "../../hooks/Usefees";

interface AllocatePanelProps {
  payment: PaymentRecord;
  bills: StatementBill[];
  currency: FeesCurrency;
  onClose: () => void;
}

export default function AllocatePanel({
  payment,
  bills,
  currency,
  onClose,
}: AllocatePanelProps) {
  const update = useUpdatePayment();
  const owing = bills.filter((bill) => toAmount(bill.owed) > 0);
  const [billId, setBillId] = useState(owing[0]?.id ?? "");
  const bill = owing.find((candidate) => candidate.id === billId);
  const most = (bill: StatementBill | undefined) =>
    bill ? Math.min(toAmount(payment.unallocated), toAmount(bill.owed)) : 0;
  const [amount, setAmount] = useState(String(most(bill)));

  function save() {
    update.mutate(
      {
        id: payment.id,
        allocations: [{ bill: billId, amount: Number(amount).toFixed(2) }],
      },
      {
        onSuccess: () => {
          toast.success("Money placed on the bill.");
          onClose();
        },
      },
    );
  }

  return (
    <SidePanel
      title="Place unallocated money"
      subtitle={`${payment.receipt_number} · ${formatMoney(payment.unallocated, currency)} not yet on a fee`}
      placement="centre"
      onClose={onClose}
      footer={
        <FeesButton
          tone="primary"
          onClick={save}
          disabled={!bill || Number(amount) <= 0 || update.isPending}
        >
          Place money
        </FeesButton>
      }
    >
      {owing.length === 0 ? (
        <p className="text-sm text-slate-500">
          Nothing is owed yet. The money stays with the student until a bill
          needs it, or it can be refunded.
        </p>
      ) : (
        <div className="space-y-4">
          <PanelField label="Bill" htmlFor="allocate-bill">
            <select
              id="allocate-bill"
              value={billId}
              onChange={(event) => {
                setBillId(event.target.value);
                setAmount(
                  String(most(owing.find((b) => b.id === event.target.value))),
                );
              }}
              className={INPUT_CLASSES}
            >
              {owing.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {termDisplayName(candidate.term.name)},{" "}
                  {candidate.term.session} (
                  {formatMoney(candidate.owed, currency)} owed)
                </option>
              ))}
            </select>
          </PanelField>
          <PanelField
            label="Amount"
            htmlFor="allocate-amount"
            hint="Fills the bill's fees in order."
          >
            <input
              id="allocate-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={INPUT_CLASSES}
            />
          </PanelField>
          {update.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {update.error.message}
            </p>
          )}
        </div>
      )}
    </SidePanel>
  );
}
