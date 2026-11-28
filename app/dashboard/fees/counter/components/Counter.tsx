"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/counter/components/Counter.tsx
//
// The quickest way to take a payment: search for a student by name or ID,
// record what they paid (oldest debt first unless chosen otherwise), and the
// receipt opens ready to print. The search clears for the next payer. This
// session's receipts stay listed for reprinting.
// ─────────────────────────────────────────

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import FeesLayout from "../../components/Feeslayout";
import { LoadError } from "../../components/Loadstate";
import PaymentForm, { OLDEST_FIRST } from "../../components/Paymentform";
import ReceiptPanel from "../../components/Receiptpanel";
import StudentAvatar from "../../components/Studentavatar";
import { formatMoney, isPositive } from "../../fees";
import { useCounterSearch, useFeesCurrency } from "../../hooks/Usefees";

export default function Counter() {
  const currency = useFeesCurrency();
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<CounterStudent | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [session, setSession] = useState<PaymentRecord[]>([]);
  const results = useCounterSearch(student ? "" : search);
  const money = (value: Money) => formatMoney(value, currency);

  function recorded(payment: PaymentRecord) {
    toast.success(`Recorded payment ${payment.receipt_number}.`);
    setSession((current) => [payment, ...current]);
    setStudent(null);
    setSearch("");
    setReceiptId(payment.id);
  }

  return (
    <FeesLayout
      title="Counter"
      description="Find the student, record the payment, print the receipt."
    >
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {student ? (
            <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <StudentAvatar
                    firstName={student.first_name}
                    lastName={student.last_name}
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {personName(student)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {student.public_id}
                      {student.arm &&
                        ` · ${student.arm.level} ${student.arm.name}`}{" "}
                      · owes {money(student.owed)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStudent(null)}
                  className="text-xs font-semibold text-violet-600 hover:text-violet-700"
                >
                  Change student
                </button>
              </div>
              <PaymentForm
                studentId={student.id}
                currency={currency}
                targets={[OLDEST_FIRST]}
                submitLabel="Record and show receipt"
                onRecorded={recorded}
                onCancel={() => setStudent(null)}
              />
              <p className="mt-3 text-xs text-slate-400">
                To put the money on a particular fee, use the student&apos;s{" "}
                <Link
                  href={`/dashboard/fees/student?id=${student.id}`}
                  className="font-semibold text-violet-600"
                >
                  account
                </Link>
                .
              </p>
            </section>
          ) : (
            <section className="space-y-3">
              <label className="relative block">
                <span className="sr-only">Find a student</span>
                <Search
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Type a name or student ID"
                  autoFocus
                  className="w-full rounded-2xl border border-slate-200 bg-white py-4 pl-12 pr-4 text-base focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                />
              </label>
              {results.isError ? (
                <LoadError error={results.error} />
              ) : search.trim() && results.data ? (
                results.data.data.length === 0 ? (
                  <p className="text-sm text-slate-500">No student matches.</p>
                ) : (
                  <ul className="space-y-2">
                    {results.data.data.map((match) => (
                      <li key={match.id}>
                        <button
                          type="button"
                          onClick={() => setStudent(match)}
                          className="flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 text-left shadow-sm hover:border-violet-200"
                        >
                          <StudentAvatar
                            firstName={match.first_name}
                            lastName={match.last_name}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {personName(match)}
                            </p>
                            <p className="text-xs text-slate-400">
                              {match.public_id}
                              {match.arm &&
                                ` · ${match.arm.level} ${match.arm.name}`}
                            </p>
                          </div>
                          <div className="text-right text-xs">
                            <p
                              className={
                                isPositive(match.owed)
                                  ? "font-bold text-rose-700"
                                  : "font-bold text-emerald-700"
                              }
                            >
                              {isPositive(match.owed)
                                ? `${money(match.owed)} owed`
                                : "Nothing owed"}
                            </p>
                            {isPositive(match.unallocated) && (
                              <p className="text-violet-700">
                                {money(match.unallocated)} not yet on a fee
                              </p>
                            )}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}
            </section>
          )}
        </div>

        <aside className="space-y-2">
          <h2 className="text-sm font-bold text-slate-700">This session</h2>
          {session.length === 0 ? (
            <p className="text-xs text-slate-400">
              Receipts recorded here appear in this list.
            </p>
          ) : (
            <ul className="divide-y divide-slate-50 rounded-2xl border border-slate-100 bg-white px-4 text-xs shadow-sm">
              {session.map((payment) => (
                <li
                  key={payment.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="truncate text-slate-600">
                    {personName(payment.student)} · {money(payment.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptId(payment.id)}
                    className="shrink-0 font-semibold text-violet-600 hover:text-violet-700"
                  >
                    {payment.receipt_number}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {receiptId && (
        <ReceiptPanel
          paymentId={receiptId}
          onClose={() => setReceiptId(null)}
        />
      )}
    </FeesLayout>
  );
}
