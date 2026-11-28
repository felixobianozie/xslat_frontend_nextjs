"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Receiptpanel.tsx
//
// Shows one payment's receipt, prints it, and (where `allowVoid`) voids the
// payment with a reason. A void the backend refuses (money from it has since
// been moved or refunded) is explained in the dialog.
// ─────────────────────────────────────────

import { useState } from "react";
import { Printer } from "lucide-react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import { formatDate, formatMoney, paymentMethodLabel } from "../fees";
import { useReceipt, useUpdatePayment } from "../hooks/Usefees";
import SidePanel from "./Sidepanel";
import { FeesButton } from "./Feeslayout";
import { LoadError, LoadingBlock } from "./Loadstate";
import { PrintTarget, ReceiptDocument, useFeesPrint } from "./Printdocs";
import VoidDialog from "./Voiddialog";

interface ReceiptPanelProps {
  paymentId: string;
  allowVoid?: boolean;
  onClose: () => void;
}

export default function ReceiptPanel({
  paymentId,
  allowVoid = false,
  onClose,
}: ReceiptPanelProps) {
  const receipt = useReceipt(paymentId);
  const update = useUpdatePayment();
  const [voiding, setVoiding] = useState(false);
  const data = receipt.data?.data;
  const { ref, print } = useFeesPrint(() =>
    data ? `Receipt ${data.receipt_number}` : "Receipt",
  );

  return (
    <>
      <SidePanel
        title={data ? `Receipt ${data.receipt_number}` : "Receipt"}
        subtitle={data ? personName(data.student) : undefined}
        onClose={onClose}
        footer={
          data && (
            <>
              {allowVoid && !data.voided && (
                <FeesButton tone="danger" onClick={() => setVoiding(true)}>
                  Void payment
                </FeesButton>
              )}
              <FeesButton tone="primary" onClick={() => print()}>
                <Printer size={14} /> Print receipt
              </FeesButton>
            </>
          )
        }
      >
        {receipt.isPending ? (
          <LoadingBlock rows={2} />
        ) : receipt.isError ? (
          <LoadError error={receipt.error} onRetry={() => receipt.refetch()} />
        ) : (
          <ReceiptSummary receipt={receipt.data.data} />
        )}
      </SidePanel>
      {data && (
        <PrintTarget printRef={ref}>
          <ReceiptDocument receipt={data} />
        </PrintTarget>
      )}
      {voiding && (
        <VoidDialog
          title="Void payment"
          description="The payment stays in history but no longer counts. If money from it has since been moved or refunded, void that first."
          confirmLabel="Void payment"
          onClose={() => setVoiding(false)}
          onConfirm={(reason) =>
            update
              .mutateAsync({ id: paymentId, void_reason: reason })
              .then(() => toast.success("Payment voided."))
          }
        />
      )}
    </>
  );
}

function ReceiptSummary({ receipt }: { receipt: FeeReceipt }) {
  const currency = receipt.school.currency;
  const money = (value: Money) => formatMoney(value, currency);
  return (
    <div className="space-y-4 text-sm">
      {receipt.voided && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          Voided: {receipt.void_reason}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <Detail label="Amount" value={money(receipt.amount)} />
        <Detail
          label="Method"
          value={paymentMethodLabel(receipt.method, receipt.source)}
        />
        <Detail
          label="Paid on"
          value={formatDate(receipt.paid_on ?? receipt.recorded_on)}
        />
        <Detail label="Recorded by" value={receipt.recorded_by ?? "—"} />
        {receipt.reference && (
          <Detail label="Reference" value={receipt.reference} />
        )}
        <Detail
          label="Still owed after"
          value={money(receipt.outstanding_after)}
        />
      </dl>
      <div>
        <h3 className="text-xs font-semibold text-slate-500">Covered</h3>
        {receipt.covered.length === 0 ? (
          <p className="mt-1 text-xs text-slate-400">Not yet on any fee.</p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-50 text-xs">
            {receipt.covered.map((line, index) => (
              <li key={index} className="flex justify-between py-1.5">
                <span className="text-slate-600">
                  {line.fee} · {line.term.name}
                </span>
                <span className="font-semibold text-slate-700">
                  {money(line.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {Number(receipt.unallocated) > 0 && (
          <p className="mt-2 text-xs text-amber-700">
            {money(receipt.unallocated)} is kept for later fees.
          </p>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-400">{label}</dt>
      <dd className="font-semibold text-slate-700">{value}</dd>
    </div>
  );
}
