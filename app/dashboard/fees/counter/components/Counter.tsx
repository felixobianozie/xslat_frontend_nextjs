"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/counter/components/Counter.tsx
//
// The quickest way to take a payment: search for a student by name or ID and
// record what they paid, with "Record" or, to print the receipt straight
// away, "Record and print". The search then clears for the next payer.
//
// Once a student is chosen their bills load, so the money can go where the
// student's account would send it: oldest debt first (the default), a whole
// term's bill (including arrears) or a single fee. Money the student already
// has that is not yet on any fee is shown, ready to place on a bill.
//
// "Recorded just now" lists the receipts recorded on this page; each opens
// its preview for printing. It empties when the page is left or reloaded.
// ─────────────────────────────────────────

import { useState } from "react";
import Link from "next/link";
import { Printer, ReceiptText, Search } from "lucide-react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import FeesLayout from "../../components/Feeslayout";
import { LoadError } from "../../components/Loadstate";
import PaymentForm, {
  OLDEST_FIRST,
  paymentTargets,
} from "../../components/Paymentform";
import ReceiptPanel from "../../components/Receiptpanel";
import { useReceiptPrinter } from "../../components/Receiptprinter";
import StudentAvatar from "../../components/Studentavatar";
import AllocatePanel from "../../student/components/Allocatepanel";
import { termDisplayName } from "@/lib/Termname";
import { armCode, formatMoney, isPositive } from "../../fees";
import {
  useCounterSearch,
  useFeesCurrency,
  usePayments,
  useStatement,
} from "../../hooks/Usefees";

export default function Counter() {
  const currency = useFeesCurrency();
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<CounterStudent | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [recorded, setRecorded] = useState<PaymentRecord[]>([]);
  const results = useCounterSearch(student ? "" : search);
  const receipts = useReceiptPrinter();
  const money = (value: Money) => formatMoney(value, currency);

  function handleRecorded(payment: PaymentRecord, print: boolean) {
    toast.success(`Recorded payment ${payment.receipt_number}.`);
    setRecorded((current) => [payment, ...current]);
    setStudent(null);
    setSearch("");
    if (print) receipts.printReceipt(payment.id);
  }

  return (
    <FeesLayout
      title="Take Fees Payments"
      description="Find the student, record the payment, print the receipt."
    >
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {student ? (
            <StudentPayment
              student={student}
              currency={currency}
              onChange={() => setStudent(null)}
              onRecorded={handleRecorded}
            />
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
                  className="w-full rounded-2xl border border-slate-200 bg-white py-4 pl-12 pr-4 text-base text-black placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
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
                          className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 text-left shadow-sm hover:border-violet-200"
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
                              {match.arm && ` · ${armCode(match.arm)}`}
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

        <aside aria-labelledby="recorded-heading" className="space-y-2">
          <div>
            <h2
              id="recorded-heading"
              className="text-sm font-bold text-slate-700"
            >
              Recorded just now
            </h2>
            <p className="text-xs text-slate-400">
              Receipts you record here stay listed for reprinting until you
              leave this page.
            </p>
          </div>
          {recorded.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-500">
                <ReceiptText size={20} aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                No receipts yet
              </p>
              <p className="mt-1 max-w-56 text-xs text-slate-400">
                Each payment you record appears here, ready to print again.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-50 rounded-2xl border border-slate-100 bg-white px-4 text-xs shadow-sm">
              {recorded.map((payment) => (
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
                    title="Preview and print the receipt"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-violet-600 hover:text-violet-700"
                  >
                    <Printer size={12} aria-hidden="true" />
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
      {receipts.target}
    </FeesLayout>
  );
}

/** The chosen student, money of theirs not yet on a fee, and the payment form
 * with every place the money can go. */
function StudentPayment({
  student,
  currency,
  onChange,
  onRecorded,
}: {
  student: CounterStudent;
  currency: FeesCurrency;
  onChange: () => void;
  onRecorded: (payment: PaymentRecord, print: boolean) => void;
}) {
  const statement = useStatement(student.id);
  const payments = usePayments({
    "student-id": student.id,
    voided: "false",
    "page-size": 100,
  });
  const [placing, setPlacing] = useState<PaymentRecord | null>(null);
  const money = (value: Money) => formatMoney(value, currency);
  const bills = statement.data?.data.bills ?? [];
  const waiting = (payments.data?.data ?? []).filter((payment) =>
    isPositive(payment.unallocated),
  );
  const targets = statement.data
    ? paymentTargets(
        bills.map((bill) => ({
          id: bill.id,
          label: `${termDisplayName(bill.term.name)}, ${bill.term.session}`,
          owed: bill.owed,
          items: bill.items,
        })),
        currency,
      )
    : [OLDEST_FIRST];

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <StudentAvatar
            firstName={student.first_name}
            lastName={student.last_name}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-800">
              {personName(student)}
            </p>
            <p className="text-xs text-slate-400">
              {student.public_id}
              {student.arm && ` · ${armCode(student.arm)}`} · owes{" "}
              {money(student.owed)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onChange}
          className="shrink-0 cursor-pointer text-xs font-semibold text-violet-600 hover:text-violet-700"
        >
          Change student
        </button>
      </div>

      {waiting.length > 0 && (
        <div className="mb-4 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2">
          <p className="text-xs font-semibold text-violet-800">
            Money not yet on any fee
          </p>
          <ul className="mt-1 space-y-1 text-xs">
            {waiting.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-violet-900">
                  {payment.receipt_number} · {money(payment.unallocated)}
                </span>
                <button
                  type="button"
                  onClick={() => setPlacing(payment)}
                  className="cursor-pointer font-semibold text-violet-700 hover:text-violet-900"
                >
                  Place on a bill
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <PaymentForm
        studentId={student.id}
        currency={currency}
        targets={targets}
        submitLabel="Record"
        offerPrint
        onRecorded={onRecorded}
        onCancel={onChange}
      />
      <p className="mt-3 text-xs text-slate-400">
        Refunds, credit moves and discounts are in the student&apos;s{" "}
        <Link
          href={`/dashboard/fees/student?id=${student.id}`}
          className="font-semibold text-violet-600"
        >
          account
        </Link>
        .
      </p>

      {placing && (
        <AllocatePanel
          payment={placing}
          bills={bills}
          currency={currency}
          onClose={() => setPlacing(null)}
        />
      )}
    </section>
  );
}
