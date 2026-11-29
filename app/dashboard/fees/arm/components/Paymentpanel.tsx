"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Paymentpanel.tsx
//
// Records a payment for one student from the class page. The money can go
// oldest-debt-first, on this term's bill or one of its fees, or on an
// earlier term's arrears.
// ─────────────────────────────────────────

import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import { termDisplayName } from "@/lib/Termname";
import SidePanel from "../../components/Sidepanel";
import PaymentForm, { paymentTargets } from "../../components/Paymentform";
import { formatMoney } from "../../fees";

interface PaymentPanelProps {
  student: ClassFeesStudent;
  term: FeesTermBrief;
  currency: FeesCurrency;
  onClose: () => void;
}

export default function PaymentPanel({
  student,
  term,
  currency,
  onClose,
}: PaymentPanelProps) {
  const targets = paymentTargets(
    [
      ...(student.bill_id
        ? [
            {
              id: student.bill_id,
              label: `${termDisplayName(term.name)}, ${term.session}`,
              owed: student.totals.owed,
              items: student.items,
            },
          ]
        : []),
      ...student.arrears.map((arrear) => ({
        id: arrear.bill_id,
        label: `Arrears: ${termDisplayName(arrear.term.name)}, ${arrear.term.session}`,
        owed: arrear.owed,
      })),
    ],
    currency,
  );

  return (
    <SidePanel
      title="Record a payment"
      subtitle={`${personName(student)} · owes ${formatMoney(student.totals.owed, currency)} this term`}
      placement="centre"
      onClose={onClose}
    >
      <PaymentForm
        studentId={student.id}
        currency={currency}
        targets={targets}
        onCancel={onClose}
        onRecorded={(payment) => {
          toast.success(`Recorded payment ${payment.receipt_number}.`);
          onClose();
        }}
      />
    </SidePanel>
  );
}
