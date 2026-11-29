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
//
// Search, filters and sorting work as on the student management page: the
// search runs when its button (or Enter) is pressed; the filters (standing,
// boarders or day students) are ticked as a draft and applied together with
// Apply; sorting applies as soon as it is picked.
// ─────────────────────────────────────────

import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Lock,
  Printer,
  Search,
  X,
} from "lucide-react";
import EmptyState from "@/app/dashboard/components/Emptystate";
import DropdownPanel from "@/app/dashboard/components/Dropdownpanel";
import FilterPanel, {
  type FilterGroupConfig,
  type FilterValues,
} from "@/app/dashboard/components/Filterpanel";
import { personName } from "@/lib/Personname";
import { termDisplayName } from "@/lib/Termname";
import FeesStatusPill from "../../components/Feesstatuspill";
import StudentAvatar from "../../components/Studentavatar";
import VoidPaymentButton from "../../components/Voidpaymentbutton";
import { FeesButton } from "../../components/Feeslayout";
import {
  formatDate,
  formatMoney,
  genderLabel,
  isPositive,
  paymentMethodLabel,
  studentMatches,
  toAmount,
} from "../../fees";

type Sort = "owed" | "name";

const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: "owed", label: "Most owed first" },
  { value: "name", label: "Name (A–Z)" },
];

const FILTER_GROUPS: FilterGroupConfig[] = [
  {
    key: "standing",
    title: "Standing",
    mode: "multi",
    options: [
      { label: "Owing", value: "owing" },
      { label: "Part-paid", value: "partial" },
      { label: "Cleared", value: "cleared" },
    ],
  },
  {
    key: "type",
    title: "Students",
    mode: "single",
    options: [
      { label: "Boarders", value: "boarder" },
      { label: "Day students", value: "day" },
    ],
  },
];

const NO_FILTERS: FilterValues = { standing: [], type: [] };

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
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterValues>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("owed");
  const [sortOpen, setSortOpen] = useState(false);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const students = useMemo(() => {
    const standing = filters.standing ?? [];
    const type = filters.type?.[0];
    const shown = data.students.filter(
      (student) =>
        studentMatches(student, search) &&
        (standing.length === 0 || standing.includes(student.status)) &&
        (!type || (type === "boarder") === student.boarder),
    );
    return shown.sort((a, b) =>
      sort === "name"
        ? personName(a).localeCompare(personName(b))
        : toAmount(b.totals.owed) +
          toAmount(b.totals.arrears) -
          (toAmount(a.totals.owed) + toAmount(a.totals.arrears)),
    );
  }, [data.students, search, filters, sort]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(searchInput.trim());
  }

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
      {/* pt-2 leaves room for the filter's reset badge on the button corner. */}
      <div className="flex flex-col gap-2 pt-2 lg:flex-row">
        <form
          onSubmit={handleSearch}
          role="search"
          aria-label="Search students"
          className="flex min-w-0 flex-1 gap-2"
        >
          <div className="relative min-w-0 flex-1">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name or student ID…"
              aria-label="Search students by name or ID"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs text-black placeholder:text-slate-400 transition-all focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
            />
            {(searchInput || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 transition-colors hover:text-slate-700"
              >
                <X size={12} />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searchInput.trim() === search}
            aria-label="Search"
            title="Search"
            className="flex cursor-pointer items-center justify-center rounded-xl bg-violet-600 px-3 py-2 text-xs text-white shadow-sm shadow-violet-200 transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search size={14} />
          </button>
        </form>

        <div className="flex justify-end gap-2">
          <FilterPanel
            groups={FILTER_GROUPS}
            applied={filters}
            onApply={setFilters}
            onReset={() => setFilters(NO_FILTERS)}
          />
          <div className="relative">
            <button
              ref={sortTriggerRef}
              type="button"
              onClick={() => setSortOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={sortOpen}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                sort !== "owed"
                  ? "border-violet-400 bg-violet-50 text-violet-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-violet-300"
              }`}
            >
              <ArrowUpDown size={12} />
              <span className="hidden sm:inline">
                {SORT_OPTIONS.find((option) => option.value === sort)?.label}
              </span>
              <span className="sm:hidden">Sort</span>
            </button>
            <DropdownPanel
              open={sortOpen}
              onClose={() => setSortOpen(false)}
              anchorRef={sortTriggerRef}
              width={208}
              align="right"
              label="Sort students"
            >
              <div className="py-1">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSort(option.value);
                        setSortOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs transition-colors ${
                        active
                          ? "bg-violet-50 font-semibold text-violet-700"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span>{option.label}</span>
                      {active && <Check size={12} />}
                    </button>
                  );
                })}
              </div>
            </DropdownPanel>
          </div>
        </div>
      </div>

      {/* The count, then the selection buttons: on the right on wider
          screens, sharing one line beneath the count on a phone. Each is
          greyed out and inactive when it does not apply. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-slate-500">
          {students.length} shown · {selected.size} selected
        </span>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          <FeesButton
            tight
            onClick={() =>
              setSelected(new Set(owing.map((student) => student.id)))
            }
            disabled={
              owing.length === 0 ||
              owing.every((student) => selected.has(student.id))
            }
          >
            Select debtors
          </FeesButton>
          <FeesButton
            tight
            onClick={() => setSelected(new Set())}
            disabled={selected.size === 0}
          >
            Clear selection
          </FeesButton>
          <FeesButton
            tight
            tone="primary"
            onClick={() => onMarkPaid(chosen)}
            disabled={selected.size === 0}
          >
            Mark as paid
          </FeesButton>
        </div>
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
                className="relative rounded-2xl border border-slate-100 bg-white shadow-sm"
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
                        {genderLabel(student.gender) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{genderLabel(student.gender)}</span>
                          </>
                        )}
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
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-120 text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-3 py-2 font-semibold">Fee</th>
                <th className="px-3 py-2 text-right font-semibold">Amount</th>
                <th className="px-3 py-2 text-right font-semibold">Discount</th>
                <th className="px-3 py-2 text-right font-semibold">Paid</th>
                <th className="px-3 py-2 text-right font-semibold">Owed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {student.items.map((item) => (
                <tr key={item.id} className="even:bg-slate-50/70">
                  <td className="px-3 py-2">
                    {item.fee.name}
                    {item.ended_on && (
                      <span className="ml-1 text-slate-400">
                        (no longer applies from {formatDate(item.ended_on)})
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {money(item.amount)}
                  </td>
                  <td
                    className="px-3 py-2 text-right tabular-nums"
                    title={item.discount?.reason}
                  >
                    {money(item.discount?.amount ?? "0")}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {money(item.paid)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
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
                  {termDisplayName(arrear.term.name)} · {arrear.term.session}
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
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onReceipt(payment.id)}
                    title="Preview and print the receipt"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-violet-600 hover:text-violet-700"
                  >
                    <Printer size={12} aria-hidden="true" />
                    {payment.receipt_number}
                  </button>
                  {!payment.voided && (
                    <VoidPaymentButton
                      paymentId={payment.id}
                      receiptNumber={payment.receipt_number}
                    />
                  )}
                </div>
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
