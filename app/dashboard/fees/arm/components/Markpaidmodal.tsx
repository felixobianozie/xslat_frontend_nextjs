"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Markpaidmodal.tsx
//
// Marks the chosen students as paid: everything each one owes, this term and
// any earlier terms, is cleared. Money the school already holds for the
// student (unallocated payments, overpayments and credit from other terms) is
// used first; anything still owed is recorded as one payment in the "Marked as
// paid" category, with no payment method and no "paid on" date. Each student
// is cleared on their own; one who cannot be cleared is reported and the rest
// still go ahead.
// ─────────────────────────────────────────

import { useState } from "react";
import { personName } from "@/lib/Personname";
import SidePanel from "../../components/Sidepanel";
import { FeesButton } from "../../components/Feeslayout";
import { formatMoney } from "../../fees";
import { useMarkPaid } from "../../hooks/Usefees";

interface MarkPaidModalProps {
  students: FeesStudentBrief[];
  currency: FeesCurrency;
  onClose: () => void;
}

export default function MarkPaidModal({
  students,
  currency,
  onClose,
}: MarkPaidModalProps) {
  const markPaid = useMarkPaid();
  const [results, setResults] = useState<MarkPaidResult[] | null>(null);

  function confirm() {
    markPaid.mutate(
      { students: students.map((student) => student.id) },
      { onSuccess: (response) => setResults(response.data.results) },
    );
  }

  return (
    <SidePanel
      title="Mark as paid"
      subtitle={`${students.length} student${students.length === 1 ? "" : "s"}`}
      placement="centre"
      onClose={onClose}
      footer={
        results ? (
          <FeesButton tone="primary" onClick={onClose}>
            Done
          </FeesButton>
        ) : (
          <>
            <FeesButton onClick={onClose}>Cancel</FeesButton>
            <FeesButton
              tone="primary"
              onClick={confirm}
              loading={markPaid.isPending}
            >
              Mark as paid
            </FeesButton>
          </>
        )
      }
    >
      {results ? (
        <ul className="space-y-2 text-sm">
          {results.map((result) => (
            <li
              key={result.student.id}
              className="rounded-xl border border-slate-100 px-3 py-2"
            >
              <p className="font-semibold text-slate-700">
                {personName(result.student)}
              </p>
              <p
                className={`text-xs ${result.error ? "text-rose-600" : "text-slate-500"}`}
              >
                {result.error
                  ? `Not cleared: ${result.error}`
                  : result.already_clear
                    ? "Already clear: nothing was owed."
                    : `Cleared. ${formatMoney(result.paid, currency)} recorded${
                        result.receipt_number
                          ? ` (${result.receipt_number})`
                          : ""
                      }${
                        Number(result.credit_used) > 0
                          ? `, ${formatMoney(result.credit_used, currency)} of their own credit used`
                          : ""
                      }.`}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            <span className="font-semibold text-slate-800">
              Clear everything owed by the selected students
            </span>
            , for this term and any earlier terms.
          </p>
          <div>
            <p>For each student:</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                <span className="font-semibold text-slate-800">
                  Money the school already holds for them is used first:
                </span>{" "}
                unallocated payments, overpayments, and credit from other terms.
              </li>
              <li>
                <span className="font-semibold text-slate-800">
                  Anything still owed is then recorded as a single payment
                </span>{" "}
                in a special category,{" "}
                <span className="font-semibold text-slate-800">
                  &ldquo;Marked as paid&rdquo;
                </span>
                . It has no payment method and no &ldquo;paid on&rdquo; date,
                because how and when it was paid isn&apos;t recorded, and it
                shows as recorded today.
              </li>
            </ol>
          </div>
          <ul className="max-h-60 space-y-1 overflow-y-auto rounded-xl bg-slate-50 px-3 py-2 text-xs">
            {students.map((student) => (
              <li key={student.id}>{personName(student)}</li>
            ))}
          </ul>
          {markPaid.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {markPaid.error.message}
            </p>
          )}
        </div>
      )}
    </SidePanel>
  );
}
