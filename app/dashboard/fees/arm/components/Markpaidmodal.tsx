"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Markpaidmodal.tsx
//
// Marks the chosen students as paid: each one's whole balance to date is
// cleared, every term together, using money they already have first and one
// bulk payment for the rest. Each student is cleared on their own; one who
// cannot be cleared is reported and the rest still go ahead.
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
              disabled={markPaid.isPending}
            >
              {markPaid.isPending ? "Working…" : "Mark as paid"}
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
            Each student&apos;s whole balance to date (this term and any
            arrears) is cleared. Money they already have is used first; one
            payment, without a method or date, records the rest.
          </p>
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
