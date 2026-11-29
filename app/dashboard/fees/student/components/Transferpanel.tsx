"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/student/components/Transferpanel.tsx
//
// Moves credit from one of the student's bills to another that owes (e.g.
// last term's overpayment onto this term). The amount starts at the most that
// can move: no more than the credit, and no more than the other bill owes.
// ─────────────────────────────────────────

import { useState } from "react";
import { toast } from "react-toastify";
import SidePanel, {
  INPUT_CLASSES,
  PanelField,
} from "../../components/Sidepanel";
import { FeesButton } from "../../components/Feeslayout";
import { formatMoney, toAmount } from "../../fees";
import { useTransferCredit } from "../../hooks/Usefees";
import { termDisplayName } from "@/lib/Termname";

interface TransferPanelProps {
  bills: StatementBill[];
  currency: FeesCurrency;
  onClose: () => void;
}

const label = (bill: StatementBill) =>
  `${termDisplayName(bill.term.name)}, ${bill.term.session}`;

export default function TransferPanel({
  bills,
  currency,
  onClose,
}: TransferPanelProps) {
  const transfer = useTransferCredit();
  const sources = bills.filter((bill) => toAmount(bill.credit) > 0);
  const targets = bills.filter((bill) => toAmount(bill.owed) > 0);
  const [fromId, setFromId] = useState(sources[0]?.id ?? "");
  const [toId, setToId] = useState(targets[0]?.id ?? "");
  const most = (from?: StatementBill, to?: StatementBill) =>
    from && to ? Math.min(toAmount(from.credit), toAmount(to.owed)) : 0;
  const [amount, setAmount] = useState(String(most(sources[0], targets[0])));

  function pick(nextFrom: string, nextTo: string) {
    setFromId(nextFrom);
    setToId(nextTo);
    setAmount(
      String(
        most(
          sources.find((bill) => bill.id === nextFrom),
          targets.find((bill) => bill.id === nextTo),
        ),
      ),
    );
  }

  function save() {
    transfer.mutate(
      { from_bill: fromId, to_bill: toId, amount: Number(amount).toFixed(2) },
      {
        onSuccess: () => {
          toast.success("Credit moved.");
          onClose();
        },
      },
    );
  }

  const ready = sources.length > 0 && targets.length > 0;

  return (
    <SidePanel
      title="Move credit"
      placement="centre"
      onClose={onClose}
      footer={
        <FeesButton
          tone="primary"
          onClick={save}
          disabled={!ready || Number(amount) <= 0 || transfer.isPending}
        >
          Move credit
        </FeesButton>
      }
    >
      {!ready ? (
        <p className="text-sm text-slate-500">
          Credit can move when one bill has credit and another still owes.
        </p>
      ) : (
        <div className="space-y-4">
          <PanelField label="From" htmlFor="transfer-from">
            <select
              id="transfer-from"
              value={fromId}
              onChange={(event) => pick(event.target.value, toId)}
              className={INPUT_CLASSES}
            >
              {sources.map((bill) => (
                <option key={bill.id} value={bill.id}>
                  {label(bill)} ({formatMoney(bill.credit, currency)} credit)
                </option>
              ))}
            </select>
          </PanelField>
          <PanelField label="To" htmlFor="transfer-to">
            <select
              id="transfer-to"
              value={toId}
              onChange={(event) => pick(fromId, event.target.value)}
              className={INPUT_CLASSES}
            >
              {targets.map((bill) => (
                <option key={bill.id} value={bill.id}>
                  {label(bill)} ({formatMoney(bill.owed, currency)} owed)
                </option>
              ))}
            </select>
          </PanelField>
          <PanelField label="Amount" htmlFor="transfer-amount">
            <input
              id="transfer-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={INPUT_CLASSES}
            />
          </PanelField>
          {transfer.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {transfer.error.message}
            </p>
          )}
        </div>
      )}
    </SidePanel>
  );
}
