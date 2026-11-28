"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Studentfeescard.tsx
//
// A student's fees at a glance, for the student profile: what they owe,
// credit, money not yet on any fee, and the terms whose results are withheld
// for unpaid fees. Links to the full fee account. Staff without a fee
// permission see a quiet note instead of an error.
// ─────────────────────────────────────────

import Link from "next/link";
import { Lock } from "lucide-react";
import { formatMoney, isPositive } from "../fees";
import { useStatement } from "../hooks/Usefees";

export default function StudentFeesCard({ studentId }: { studentId: string }) {
  const statement = useStatement(studentId);
  const data = statement.data?.data;
  const withheld = (data?.bills ?? []).filter(
    (bill) => bill.results_withheld_by.length > 0,
  );

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Fees</h2>
          <p className="text-xs text-slate-400">
            Across every term at this school.
          </p>
        </div>
        {data && (
          <Link
            href={`/dashboard/fees/student?id=${studentId}`}
            className="text-xs font-semibold text-violet-600 hover:text-violet-700"
          >
            Open fee account
          </Link>
        )}
      </div>

      {statement.isPending ? (
        <p className="mt-3 text-xs text-slate-400">Loading…</p>
      ) : statement.isError ? (
        <p className="mt-3 text-xs text-slate-400">
          {statement.error.status === 403
            ? "Fee details are not available to you."
            : "Fee details could not be loaded."}
        </p>
      ) : (
        data && (
          <div className="mt-3 space-y-2">
            <dl className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-slate-400">Owed</dt>
                <dd
                  className={`font-bold ${isPositive(data.summary.owed) ? "text-rose-700" : "text-emerald-700"}`}
                >
                  {formatMoney(data.summary.owed, data.school.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Credit</dt>
                <dd className="font-bold text-slate-700">
                  {formatMoney(
                    data.summary.credit_on_bills,
                    data.school.currency,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Not yet on a fee</dt>
                <dd className="font-bold text-slate-700">
                  {formatMoney(data.summary.unallocated, data.school.currency)}
                </dd>
              </div>
            </dl>
            {withheld.map((bill) => (
              <p
                key={bill.id}
                className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800"
              >
                <Lock size={11} aria-hidden="true" />
                {bill.term.name} {bill.term.session} results withheld until{" "}
                {bill.results_withheld_by.join(", ")} paid
              </p>
            ))}
          </div>
        )
      )}
    </section>
  );
}
