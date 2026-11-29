"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/student/components/Accounthistory.tsx
//
// The student's fees account history, oldest first, written so that someone
// with no accounting background can follow it:
//   - each entry has a coloured badge saying what it is (school charge,
//     payment, refund, credit moved, results waiver) and a plain explanation;
//   - money that adds to what is owed and money that takes away from it sit
//     in separate columns;
//   - every row ends with where the account stands afterwards, in words
//     ("₦10,000 owed", "₦5,000 in credit", "Settled");
//   - an opening row starts the history at nothing owed, and a closing row
//     gives where it stands now.
// A school charge opens ("VIEW BREAKDOWN") to list the term's fees and
// discounts; its total is
// the bill's own figure. Voided entries are shown struck through and are not
// counted. Wide screens get a table; phones get one card per entry.
// ─────────────────────────────────────────

import { Fragment, useState, type ReactNode } from "react";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ChevronDown,
  FileText,
  ShieldCheck,
  Undo2,
} from "lucide-react";
import { formatDate, formatMoney, toAmount } from "../../fees";
import {
  balanceWords,
  describeEntry,
  openingDate,
  STATEMENT_KEY,
  type EntryKind,
} from "../../statement";

interface AccountHistoryProps {
  statement: FeeStatement;
  /** Offered on refunds, credit moves and waivers that are not voided. */
  onVoid: (event: StatementEvent) => void;
}

const BADGE_STYLES: Record<EntryKind, string> = {
  charge: "bg-rose-50 text-rose-700 ring-rose-100",
  payment: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  refund: "bg-amber-50 text-amber-700 ring-amber-100",
  credit: "bg-slate-100 text-slate-600 ring-slate-200",
  waiver: "bg-violet-50 text-violet-700 ring-violet-100",
};

const BADGE_ICONS: Record<EntryKind, ReactNode> = {
  charge: <FileText size={12} aria-hidden="true" />,
  payment: <ArrowDownCircle size={12} aria-hidden="true" />,
  refund: <Undo2 size={12} aria-hidden="true" />,
  credit: <ArrowLeftRight size={12} aria-hidden="true" />,
  waiver: <ShieldCheck size={12} aria-hidden="true" />,
};

const BALANCE_TONES = {
  owed: "text-rose-700",
  credit: "text-emerald-700",
  settled: "text-slate-500",
};

const VOIDABLE: StatementEventType[] = ["refund", "credit_moved", "waiver"];

export default function AccountHistory({
  statement,
  onVoid,
}: AccountHistoryProps) {
  const currency = statement.school.currency;
  const money = (value: Money) => formatMoney(value, currency);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const billsById = new Map(statement.bills.map((bill) => [bill.id, bill]));
  const closing = balanceWords(statement.summary.balance, currency);
  const opening = openingDate(statement);

  function toggle(index: number) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  const entries = statement.events.map((event, index) => {
    const view = describeEntry(event, currency);
    const bill =
      event.type === "charge" ? billsById.get(event.reference) : undefined;
    return {
      event,
      index,
      view,
      bill,
      after: balanceWords(event.balance, currency),
    };
  });

  function voidAction(event: StatementEvent) {
    if (event.voided || !VOIDABLE.includes(event.type)) return null;
    return (
      <button
        type="button"
        onClick={() => onVoid(event)}
        className="shrink-0 cursor-pointer rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-100 hover:text-rose-700"
      >
        {event.type === "waiver" ? "Withdraw" : "Void"}
      </button>
    );
  }

  function breakdownToggle(index: number, isOpen: boolean) {
    return (
      <button
        type="button"
        onClick={() => toggle(index)}
        aria-expanded={isOpen}
        className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-violet-600 hover:text-violet-700"
      >
        {isOpen ? "HIDE BREAKDOWN" : "VIEW BREAKDOWN"}
        <ChevronDown
          size={12}
          className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
    );
  }

  return (
    <section aria-label="Account history" className="space-y-3">
      <div>
        <h2 className="text-sm font-bold text-slate-700">Account history</h2>
        <p className="mt-0.5 text-xs text-slate-500">{STATEMENT_KEY}</p>
      </div>

      {/* Wide screens: a table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm md:block">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Date
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                What happened
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Adds to what&apos;s owed
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Paid / taken off
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Balance after
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            <tr className="bg-slate-50/60">
              <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                {opening ? formatDate(opening) : "—"}
              </td>
              <td className="px-4 py-3 font-semibold text-slate-600">
                Opening balance
              </td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-700">
                {money("0")}
              </td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                {money("0")}
              </td>
              <td className="px-4 py-3 text-right font-semibold text-slate-500">
                Settled
              </td>
              <td className="px-4 py-3" />
            </tr>
            {entries.map(({ event, index, view, bill, after }) => {
              const isOpen = open.has(index);
              return (
                <Fragment key={index}>
                  <tr className={event.voided ? "text-slate-400" : ""}>
                    <td className="whitespace-nowrap px-4 py-3 align-top">
                      {formatDate(event.date)}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <Badge kind={view.kind} label={view.badge} />
                      <p
                        className={`mt-1 font-semibold ${event.voided ? "line-through" : "text-slate-800"}`}
                      >
                        {view.title}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {event.voided ? "Voided, not counted." : view.detail}
                      </p>
                      {bill && breakdownToggle(index, isOpen)}
                    </td>
                    <td className="px-4 py-3 text-right align-top font-semibold tabular-nums text-rose-700">
                      {view.adds && (
                        <span
                          className={
                            event.voided ? "text-slate-400 line-through" : ""
                          }
                        >
                          +{money(view.adds)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-top font-semibold tabular-nums text-emerald-700">
                      {view.reduces && (
                        <span
                          className={
                            event.voided ? "text-slate-400 line-through" : ""
                          }
                        >
                          −{money(view.reduces)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                      {view.changesBalance ? (
                        <span
                          className={`font-bold ${BALANCE_TONES[after.tone]}`}
                        >
                          {after.text}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          No change
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      {voidAction(event)}
                    </td>
                  </tr>
                  {bill && isOpen && (
                    <tr className="bg-slate-50/60">
                      <td />
                      <td colSpan={4} className="px-4 pb-4 pt-1">
                        <FeeBreakdown bill={bill} currency={currency} />
                      </td>
                      <td />
                    </tr>
                  )}
                </Fragment>
              );
            })}
            <tr className="bg-slate-50">
              <td className="px-4 py-3 text-slate-400">Now</td>
              <td className="px-4 py-3 font-bold text-slate-800">
                Balance now
              </td>
              <td className="px-4 py-3" />
              <td className="px-4 py-3" />
              <td
                className={`px-4 py-3 text-right text-sm font-bold ${BALANCE_TONES[closing.tone]}`}
              >
                {closing.text}
              </td>
              <td className="px-4 py-3" />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Phones: one card per entry */}
      <ol className="space-y-2 md:hidden">
        <li className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <span className="font-semibold text-slate-600">
              Opening balance
            </span>
            <span className="shrink-0 text-[11px] text-slate-400">
              {opening ? formatDate(opening) : "—"}
            </span>
          </div>
          <p className="mt-1.5 flex gap-4 font-semibold tabular-nums">
            <span className="text-rose-700">Added {money("0")}</span>
            <span className="text-emerald-700">Paid {money("0")}</span>
          </p>
          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            Balance after:{" "}
            <span className="font-bold text-slate-500">Settled</span>
          </p>
        </li>
        {entries.map(({ event, index, view, bill, after }) => {
          const isOpen = open.has(index);
          const amount = view.adds
            ? `+${money(view.adds)}`
            : view.reduces
              ? `−${money(view.reduces)}`
              : "";
          return (
            <li
              key={index}
              className={`rounded-2xl border border-slate-100 bg-white px-4 py-3 text-xs shadow-sm ${event.voided ? "text-slate-400" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <Badge kind={view.kind} label={view.badge} />
                <span className="shrink-0 text-[11px] text-slate-400">
                  {formatDate(event.date)}
                </span>
              </div>
              <p
                className={`mt-1.5 font-semibold ${event.voided ? "line-through" : "text-slate-800"}`}
              >
                {view.title}
              </p>
              <p className="text-[11px] text-slate-400">
                {event.voided ? "Voided, not counted." : view.detail}
              </p>
              {amount && (
                <p
                  className={`mt-1.5 text-sm font-bold tabular-nums ${
                    event.voided
                      ? "line-through"
                      : view.adds
                        ? "text-rose-700"
                        : "text-emerald-700"
                  }`}
                >
                  {amount}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <span className="text-[11px] text-slate-500">
                  Balance after:{" "}
                  {view.changesBalance ? (
                    <span className={`font-bold ${BALANCE_TONES[after.tone]}`}>
                      {after.text}
                    </span>
                  ) : (
                    <span className="text-slate-400">No change</span>
                  )}
                </span>
                {voidAction(event)}
              </div>
              {bill && breakdownToggle(index, isOpen)}
              {bill && isOpen && (
                <div className="mt-2">
                  <FeeBreakdown bill={bill} currency={currency} />
                </div>
              )}
            </li>
          );
        })}
        <li className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
          <span className="font-bold text-slate-800">Balance now</span>
          <span className={`text-sm font-bold ${BALANCE_TONES[closing.tone]}`}>
            {closing.text}
          </span>
        </li>
      </ol>
    </section>
  );
}

function Badge({ kind, label }: { kind: EntryKind; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${BADGE_STYLES[kind]}`}
    >
      {BADGE_ICONS[kind]}
      {label}
    </span>
  );
}

/** What made up a term's charge: each fee, any discount, and the bill's
 * total. */
function FeeBreakdown({
  bill,
  currency,
}: {
  bill: StatementBill;
  currency: FeesCurrency;
}) {
  const money = (value: Money) => formatMoney(value, currency);
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-100 bg-white">
      <table className="w-full min-w-96 text-left text-[11px]">
        <thead className="border-b border-slate-100 bg-slate-50 uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-3 py-2 font-semibold">Fee</th>
            <th className="px-3 py-2 text-right font-semibold">Amount</th>
            <th className="px-3 py-2 text-right font-semibold">Discount</th>
            <th className="px-3 py-2 text-right font-semibold">Charged</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {bill.items.map((item) => (
            <tr key={item.id} className="even:bg-slate-50/70">
              <td className="px-3 py-2">
                {item.fee.name}
                {item.ended_on && (
                  <span className="block text-[10px] text-slate-400">
                    No longer applies from {formatDate(item.ended_on)}
                  </span>
                )}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {money(item.amount)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {item.discount ? (
                  <span title={item.discount.reason}>
                    −{money(item.discount.amount)}
                    <span className="block text-[10px] text-slate-400">
                      {item.discount.reason}
                    </span>
                  </span>
                ) : (
                  <span className="text-slate-400">None</span>
                )}
              </td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                {money(
                  String(
                    toAmount(item.amount) -
                      toAmount(item.discount?.amount ?? "0"),
                  ),
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
            <td className="px-3 py-2" colSpan={3}>
              Total charged for the term
            </td>
            <td className="px-3 py-2 text-right tabular-nums">
              {money(bill.charged)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
