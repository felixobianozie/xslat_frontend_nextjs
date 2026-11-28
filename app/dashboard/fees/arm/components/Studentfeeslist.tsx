"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Studentfeeslist.tsx
//
// The students of one class with their fees for the term. Each row shows the
// student's standing (counting arrears), what they owe this term, arrears and
// money not yet on any fee; a lock marks an unpaid fee that withholds results
// (subject to the school's setting and any waiver). A row opens to show the
// fee lines, arrears, recent payments and the actions for that student.
// Students can be selected for Mark as paid.
// ─────────────────────────────────────────

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Lock, Search } from "lucide-react";
import EmptyState from "@/app/dashboard/components/Emptystate";
import { personName } from "@/lib/Personname";
import FeesStatusPill from "../../components/Feesstatuspill";
import StudentAvatar from "../../components/Studentavatar";
import { FeesButton } from "../../components/Feeslayout";
import {
  formatDate,
  formatMoney,
  isPositive,
  paymentMethodLabel,
  studentMatches,
  toAmount,
} from "../../fees";

type StandingFilter = "" | FeeStanding;
type TypeFilter = "" | "boarder" | "day";
type Sort = "owed" | "name";

interface StudentFeesListProps {
  data: ClassFeesResponse;
  onPay: (student: ClassFeesStudent) => void;
  onDiscount: (student: ClassFeesStudent) => void;
  onWaive: (student: ClassFeesStudent) => void;
  onInvoice: (student: ClassFeesStudent) => void;
  onReceipt: (paymentId: string) => void;
  onMarkPaid: (students: ClassFeesStudent[]) => void;
}

/** True when an unpaid fee on the bill withholds results. */
function hasUnpaidRestrictiveFee(student: ClassFeesStudent): boolean {
  return student.items.some(
    (item) =>
      item.fee.restrictions.includes("view_results") && isPositive(item.owed),
  );
}

export default function StudentFeesList({
  data,
  onPay,
  onDiscount,
  onWaive,
  onInvoice,
  onReceipt,
  onMarkPaid,
}: StudentFeesListProps) {
  const { currency } = data;
  const money = (value: Money) => formatMoney(value, currency);
  const [search, setSearch] = useState("");
  const [standing, setStanding] = useState<StandingFilter>("");
  const [type, setType] = useState<TypeFilter>("");
  const [sort, setSort] = useState<Sort>("owed");
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const students = useMemo(() => {
    const shown = data.students.filter(
      (student) =>
        studentMatches(student, search) &&
        (!standing || student.status === standing) &&
        (!type || (type === "boarder") === student.boarder),
    );
    return shown.sort((a, b) =>
      sort === "name"
        ? personName(a).localeCompare(personName(b))
        : toAmount(b.totals.owed) +
          toAmount(b.totals.arrears) -
          (toAmount(a.totals.owed) + toAmount(a.totals.arrears)),
    );
  }, [data.students, search, standing, type, sort]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const owing = students.filter((student) => student.status !== "cleared");
  const chosen = data.students.filter((student) => selected.has(student.id));

  return (
    <section aria-label="Students" className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative w-full sm:max-w-xs">
          <span className="sr-only">Search students</span>
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or student ID"
            className="w-full rounded-full border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs focus:border-violet-400 focus:outline-none"
          />
        </label>
        <Choice
          label="Standing"
          value={standing}
          onChange={(value) => setStanding(value as StandingFilter)}
          options={[
            ["", "All"],
            ["owing", "Owing"],
            ["partial", "Part-paid"],
            ["cleared", "Cleared"],
          ]}
        />
        <Choice
          label="Students"
          value={type}
          onChange={(value) => setType(value as TypeFilter)}
          options={[
            ["", "All"],
            ["boarder", "Boarders"],
            ["day", "Day"],
          ]}
        />
        <Choice
          label="Sort"
          value={sort}
          onChange={(value) => setSort(value as Sort)}
          options={[
            ["owed", "Most owed"],
            ["name", "Name"],
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>
          {students.length} shown · {selected.size} selected
        </span>
        <button
          type="button"
          className="font-semibold text-violet-600 hover:text-violet-700"
          onClick={() =>
            setSelected(new Set(owing.map((student) => student.id)))
          }
        >
          Select everyone who owes
        </button>
        {selected.size > 0 && (
          <>
            <button
              type="button"
              className="font-semibold text-slate-500 hover:text-slate-700"
              onClick={() => setSelected(new Set())}
            >
              Clear selection
            </button>
            <FeesButton tone="primary" onClick={() => onMarkPaid(chosen)}>
              Mark {selected.size} as paid
            </FeesButton>
          </>
        )}
      </div>

      {students.length === 0 ? (
        <EmptyState variant="search" title="No student matches" />
      ) : (
        <ul className="space-y-2">
          {students.map((student) => {
            const open = openId === student.id;
            return (
              <li
                key={student.id}
                className="rounded-2xl border border-slate-100 bg-white shadow-sm"
              >
                <div className="flex items-center gap-3 px-3 py-3 sm:px-4">
                  <input
                    type="checkbox"
                    checked={selected.has(student.id)}
                    onChange={() => toggle(student.id)}
                    aria-label={`Select ${personName(student)}`}
                    className="h-4 w-4 accent-violet-600"
                  />
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : student.id)}
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <StudentAvatar
                      firstName={student.first_name}
                      lastName={student.last_name}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {personName(student)}
                      </p>
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                        <span className="font-mono">{student.public_id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{student.boarder ? "Boarder" : "Day"}</span>
                        <FeesStatusPill status={student.status} />
                        {hasUnpaidRestrictiveFee(student) && (
                          <span
                            title="A fee that withholds results is unpaid"
                            className="inline-flex items-center gap-1 text-amber-700"
                          >
                            <Lock size={11} aria-hidden="true" />
                            <span className="sr-only">
                              A fee that withholds results is unpaid
                            </span>
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="text-sm font-bold text-slate-800">
                        {money(student.totals.owed)}
                      </p>
                      <p className="text-xs text-slate-400">owed this term</p>
                    </div>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-slate-300 transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-3 text-xs sm:hidden">
                  <span className="font-semibold text-slate-700">
                    {money(student.totals.owed)} owed this term
                  </span>
                </div>
                {(isPositive(student.totals.arrears) ||
                  isPositive(student.totals.credit) ||
                  isPositive(student.totals.unallocated)) && (
                  <p className="flex flex-wrap gap-x-4 px-3 pb-3 text-xs sm:px-4">
                    {isPositive(student.totals.arrears) && (
                      <span className="text-amber-700">
                        + {money(student.totals.arrears)} arrears
                      </span>
                    )}
                    {isPositive(student.totals.credit) && (
                      <span className="text-emerald-700">
                        {money(student.totals.credit)} credit
                      </span>
                    )}
                    {isPositive(student.totals.unallocated) && (
                      <span className="text-violet-700">
                        {money(student.totals.unallocated)} not yet on a fee
                      </span>
                    )}
                  </p>
                )}
                {open && (
                  <StudentDetail
                    student={student}
                    currency={currency}
                    onPay={() => onPay(student)}
                    onDiscount={() => onDiscount(student)}
                    onWaive={() => onWaive(student)}
                    onInvoice={() => onInvoice(student)}
                    onReceipt={onReceipt}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function StudentDetail({
  student,
  currency,
  onPay,
  onDiscount,
  onWaive,
  onInvoice,
  onReceipt,
}: {
  student: ClassFeesStudent;
  currency: FeesCurrency;
  onPay: () => void;
  onDiscount: () => void;
  onWaive: () => void;
  onInvoice: () => void;
  onReceipt: (paymentId: string) => void;
}) {
  const money = (value: Money) => formatMoney(value, currency);
  return (
    <div className="space-y-4 border-t border-slate-100 px-3 py-4 sm:px-4">
      <div className="flex flex-wrap gap-2">
        <FeesButton tone="primary" onClick={onPay}>
          Record payment
        </FeesButton>
        {student.bill_id && (
          <FeesButton onClick={onDiscount}>Discounts</FeesButton>
        )}
        {student.bill_id && <FeesButton onClick={onWaive}>Waiver</FeesButton>}
        {student.bill_id && (
          <FeesButton onClick={onInvoice}>Print invoice</FeesButton>
        )}
        <FeesButton href={`/dashboard/fees/student?id=${student.id}`}>
          Account
        </FeesButton>
      </div>

      {student.items.length === 0 ? (
        <p className="text-xs text-slate-400">
          No fees apply to this student this term.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-120 text-left text-xs">
            <thead className="text-slate-400">
              <tr>
                <th className="py-1 font-medium">Fee</th>
                <th className="py-1 text-right font-medium">Amount</th>
                <th className="py-1 text-right font-medium">Discount</th>
                <th className="py-1 text-right font-medium">Paid</th>
                <th className="py-1 text-right font-medium">Owed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-slate-700">
              {student.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-1.5">
                    {item.fee.name}
                    {item.ended_on && (
                      <span className="ml-1 text-slate-400">
                        (no longer applies from {formatDate(item.ended_on)})
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 text-right">{money(item.amount)}</td>
                  <td
                    className="py-1.5 text-right"
                    title={item.discount?.reason}
                  >
                    {item.discount ? money(item.discount.amount) : "—"}
                  </td>
                  <td className="py-1.5 text-right">{money(item.paid)}</td>
                  <td className="py-1.5 text-right font-semibold">
                    {money(item.owed)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {student.arrears.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-500">Arrears</h4>
          <ul className="mt-1 text-xs">
            {student.arrears.map((arrear) => (
              <li key={arrear.bill_id} className="flex justify-between py-1">
                <span className="text-slate-600">
                  {arrear.term.name} {arrear.term.session}
                </span>
                <span className="font-semibold text-amber-700">
                  {money(arrear.owed)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold text-slate-500">
          Recent payments
        </h4>
        {student.payments.length === 0 ? (
          <p className="mt-1 text-xs text-slate-400">No payments yet.</p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-50 text-xs">
            {student.payments.slice(0, 5).map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span
                  className={
                    payment.voided
                      ? "text-slate-400 line-through"
                      : "text-slate-600"
                  }
                >
                  {formatDate(payment.paid_on ?? payment.recorded_on)} ·{" "}
                  {paymentMethodLabel(payment.method, payment.source)} ·{" "}
                  {money(payment.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onReceipt(payment.id)}
                  className="shrink-0 font-semibold text-violet-600 hover:text-violet-700"
                >
                  {payment.receipt_number}
                </button>
              </li>
            ))}
          </ul>
        )}
        {student.payments.length > 5 && (
          <Link
            href={`/dashboard/fees/student?id=${student.id}`}
            className="mt-1 inline-block text-xs font-semibold text-violet-600"
          >
            All payments in the account
          </Link>
        )}
      </div>
    </div>
  );
}

function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-500">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-violet-400 focus:outline-none"
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
