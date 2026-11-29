"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Voidpaymentbutton.tsx
//
// The red Void button shown beside a payment's receipt link, and the
// confirmation it opens. Voiding asks for a reason; the payment stays in
// history but no longer counts. A void the backend refuses (money from the
// payment has since been moved or refunded) is explained in the dialog.
// ─────────────────────────────────────────

import { useState } from "react";
import { toast } from "react-toastify";
import { useUpdatePayment } from "../hooks/Usefees";
import VoidDialog from "./Voiddialog";

interface VoidPaymentButtonProps {
  paymentId: string;
  receiptNumber: string;
}

export default function VoidPaymentButton({
  paymentId,
  receiptNumber,
}: VoidPaymentButtonProps) {
  const update = useUpdatePayment();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Void payment ${receiptNumber}`}
        className="shrink-0 cursor-pointer rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 hover:text-rose-700"
      >
        Void
      </button>
      {confirming && (
        <VoidDialog
          title={`Void payment ${receiptNumber}`}
          description="The payment stays in history but no longer counts. If money from it has since been moved or refunded, void that first."
          confirmLabel="Void payment"
          onClose={() => setConfirming(false)}
          onConfirm={(reason) =>
            update
              .mutateAsync({ id: paymentId, void_reason: reason })
              .then(() => toast.success(`Payment ${receiptNumber} voided.`))
          }
        />
      )}
    </>
  );
}
