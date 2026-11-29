"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Printdocs.tsx
//
// The printed fee documents: receipt, invoice (one per page when printing a
// class) and statement. They render into a hidden element that react-to-print
// prints; useFeesPrint() wires that up.
//
// FEES_PRINT_STYLE holds the one rule Tailwind cannot express (the page
// margins). Page breaks use Tailwind's break-after-page. Paper size and
// orientation stay with the print dialog.
// ─────────────────────────────────────────

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { useReactToPrint } from "react-to-print";
import { personName } from "@/lib/Personname";
import {
  armCode,
  formatDate,
  formatMoney,
  paymentMethodLabel,
  toAmount,
} from "../fees";
import {
  balanceWords,
  describeEntry,
  openingDate,
  STATEMENT_KEY,
  termWithSession,
} from "../statement";

const FEES_PRINT_STYLE = `
  @page { size: auto; margin: 14mm 12mm; }
`;

/**
 * A hidden print target and the function that prints it. `print` stays the
 * same function between renders: react-to-print makes a new one whenever an
 * option changes identity, so the title is read through a ref instead of
 * being passed as a new function each render.
 */
export function useFeesPrint(documentTitle: () => string) {
  const ref = useRef<HTMLDivElement>(null);
  const titleRef = useRef(documentTitle);
  useEffect(() => {
    titleRef.current = documentTitle;
  });
  const stableTitle = useCallback(() => titleRef.current(), []);
  const print = useReactToPrint({
    contentRef: ref,
    documentTitle: stableTitle,
    pageStyle: FEES_PRINT_STYLE,
  });
  return { ref, print };
}

/** Where a print document lives until it is printed. */
export function PrintTarget({
  printRef,
  children,
}: {
  printRef: React.RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  return (
    <div className="hidden">
      <div ref={printRef} className="bg-white p-2 text-[11px] text-black">
        {children}
      </div>
    </div>
  );
}

function SchoolHeading({
  school,
  title,
}: {
  school: FeesSchoolHeader;
  title: string;
}) {
  const place = [school.address, school.city, school.state]
    .filter(Boolean)
    .join(", ");
  return (
    <div className="mb-3 border-b-2 border-black pb-2 text-center">
      <p className="text-base font-bold uppercase">{school.name}</p>
      {place && <p>{place}</p>}
      <p className="mt-1 text-sm font-bold tracking-wide">{title}</p>
    </div>
  );
}

function StudentLines({
  student,
  arm,
}: {
  student: FeesStudentBrief;
  arm: FeesArmBrief | null;
}) {
  return (
    <div className="mb-3 grid grid-cols-2 gap-1">
      <p>
        <span className="font-semibold">Student:</span> {personName(student)}
      </p>
      <p>
        <span className="font-semibold">Student ID:</span> {student.public_id}
      </p>
      {arm && (
        <p>
          <span className="font-semibold">Class:</span> {armCode(arm)}
        </p>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className={`flex justify-between py-0.5 ${bold ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

// ── Receipt ─────────────────────────────────────────────────────────────────

export function ReceiptDocument({ receipt }: { receipt: FeeReceipt }) {
  const currency = receipt.school.currency;
  return (
    <div className="relative">
      {receipt.voided && (
        <p className="absolute inset-x-0 top-1/3 text-center text-6xl font-bold text-black/15">
          VOID
        </p>
      )}
      <SchoolHeading school={receipt.school} title="PAYMENT RECEIPT" />
      <div className="mb-3 grid grid-cols-2 gap-1">
        <p>
          <span className="font-semibold">Receipt:</span>{" "}
          {receipt.receipt_number}
        </p>
        <p>
          <span className="font-semibold">Date:</span>{" "}
          {formatDate(receipt.paid_on ?? receipt.recorded_on)}
        </p>
      </div>
      <StudentLines student={receipt.student} arm={receipt.arm} />
      <table className="mb-3 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1">For</th>
            <th className="py-1">Term</th>
            <th className="py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {receipt.covered.map((line, index) => (
            <tr key={index} className="border-b border-black/30">
              <td className="py-1">{line.fee}</td>
              <td className="py-1">{line.term.name}</td>
              <td className="py-1 text-right">
                {formatMoney(line.amount, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Row
        label="Amount received"
        value={formatMoney(receipt.amount, currency)}
        bold
      />
      {Number(receipt.unallocated) > 0 && (
        <Row
          label="Kept for later fees"
          value={formatMoney(receipt.unallocated, currency)}
        />
      )}
      <Row
        label="Method"
        value={paymentMethodLabel(receipt.method, receipt.source)}
      />
      {receipt.reference && <Row label="Reference" value={receipt.reference} />}
      <Row
        label="Still owed after this payment"
        value={formatMoney(receipt.outstanding_after, currency)}
      />
      <p className="mt-4">Recorded by: {receipt.recorded_by ?? "—"}</p>
      {receipt.voided && (
        <p className="mt-1 font-bold">Voided: {receipt.void_reason}</p>
      )}
    </div>
  );
}

// ── Invoices ────────────────────────────────────────────────────────────────

export function InvoiceDocuments({ invoices }: { invoices: FeeInvoices }) {
  const currency = invoices.school.currency;
  return (
    <>
      {invoices.invoices.map((invoice) => (
        <div key={invoice.bill_id} className="break-after-page">
          <SchoolHeading
            school={invoices.school}
            title={`FEE INVOICE: ${termWithSession(invoices.term)}`}
          />
          <p className="mb-2">Issued: {formatDate(invoices.issued_on)}</p>
          <StudentLines student={invoice.student} arm={invoice.arm} />
          <table className="mb-3 w-full border-collapse">
            <thead>
              <tr className="border-y border-black text-left">
                <th className="py-1">Fee</th>
                <th className="py-1 text-right">Amount</th>
                <th className="py-1 text-right">Discount</th>
                <th className="py-1 text-right">Paid</th>
                <th className="py-1 text-right">Owed</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.id} className="border-b border-black/30">
                  <td className="py-1">{item.fee.name}</td>
                  <td className="py-1 text-right">
                    {formatMoney(item.amount, currency)}
                  </td>
                  <td className="py-1 text-right">
                    {item.discount
                      ? formatMoney(item.discount.amount, currency)
                      : "—"}
                  </td>
                  <td className="py-1 text-right">
                    {formatMoney(item.paid, currency)}
                  </td>
                  <td className="py-1 text-right">
                    {formatMoney(item.owed, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Row
            label="This term owed"
            value={formatMoney(invoice.owed, currency)}
          />
          {invoice.arrears.map((arrear) => (
            <Row
              key={arrear.bill_id}
              label={`Arrears: ${termWithSession(arrear.term)}`}
              value={formatMoney(arrear.owed, currency)}
            />
          ))}
          {Number(invoice.credit_available) > 0 && (
            <Row
              label="Credit available"
              value={formatMoney(invoice.credit_available, currency)}
            />
          )}
          <Row
            label="Total due"
            value={formatMoney(invoice.total_due, currency)}
            bold
          />
          {invoices.school.payment_instructions && (
            <div className="mt-4 border border-black p-2">
              <p className="font-semibold">How to pay</p>
              <p className="whitespace-pre-line">
                {invoices.school.payment_instructions}
              </p>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

// ── Statement ───────────────────────────────────────────────────────────────

/** The student fees account statement, worded like the account page's
 * history (see statement.ts): what each entry is, what it added to or took
 * off what is owed, and where the account stood afterwards. Each school
 * charge lists the term's fees beneath it. */
export function StatementDocument({ statement }: { statement: FeeStatement }) {
  const currency = statement.school.currency;
  const money = (value: Money) => formatMoney(value, currency);
  const billsById = new Map(statement.bills.map((bill) => [bill.id, bill]));
  const closing = balanceWords(statement.summary.balance, currency);
  const opening = openingDate(statement);

  return (
    <div>
      <SchoolHeading
        school={statement.school}
        title="STUDENT FEES ACCOUNT STATEMENT"
      />
      <StudentLines
        student={statement.student}
        arm={statement.bills.at(-1)?.arm ?? null}
      />
      <p className="mb-2 italic">{STATEMENT_KEY}</p>
      <table className="mb-3 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1">Date</th>
            <th className="py-1">What happened</th>
            <th className="py-1 text-right">Adds to owed</th>
            <th className="py-1 text-right">Paid / taken off</th>
            <th className="py-1 text-right">Balance after</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-black/30">
            <td className="py-1">{opening ? formatDate(opening) : "—"}</td>
            <td className="py-1 font-semibold">Opening balance</td>
            <td className="py-1 text-right">{money("0")}</td>
            <td className="py-1 text-right">{money("0")}</td>
            <td className="py-1 text-right">Settled</td>
          </tr>
          {statement.events.map((event, index) => {
            const view = describeEntry(event, currency);
            const after = balanceWords(event.balance, currency);
            const bill =
              event.type === "charge"
                ? billsById.get(event.reference)
                : undefined;
            return (
              <Fragment key={index}>
                <tr
                  className={`border-b border-black/30 align-top ${event.voided ? "line-through" : ""}`}
                >
                  <td className="py-1">{formatDate(event.date)}</td>
                  <td className="py-1">
                    <span className="font-bold">{view.badge}:</span>{" "}
                    {view.title}
                    <span className="block text-[10px]">
                      {event.voided ? "Voided, not counted." : view.detail}
                    </span>
                  </td>
                  <td className="py-1 text-right">
                    {view.adds ? `+${money(view.adds)}` : ""}
                  </td>
                  <td className="py-1 text-right">
                    {view.reduces ? `-${money(view.reduces)}` : ""}
                  </td>
                  <td className="py-1 text-right">
                    {view.changesBalance ? after.text : "No change"}
                  </td>
                </tr>
                {bill?.items.map((item) => (
                  <tr key={item.id} className="text-[10px]">
                    <td />
                    <td className="py-0.5 pl-4">
                      {item.fee.name}
                      {item.discount &&
                        ` (discount ${money(item.discount.amount)}: ${item.discount.reason})`}
                      {item.ended_on &&
                        ` (no longer applies from ${formatDate(item.ended_on)})`}
                    </td>
                    <td className="py-0.5 text-right">
                      {money(
                        String(
                          toAmount(item.amount) -
                            toAmount(item.discount?.amount ?? "0"),
                        ),
                      )}
                    </td>
                    <td />
                    <td />
                  </tr>
                ))}
              </Fragment>
            );
          })}
          <tr className="border-y border-black font-bold">
            <td className="py-1">Now</td>
            <td className="py-1">Balance now</td>
            <td />
            <td />
            <td className="py-1 text-right">{closing.text}</td>
          </tr>
        </tbody>
      </table>
      <Row label="Owed" value={money(statement.summary.owed)} />
      <Row
        label="Credit on bills"
        value={money(statement.summary.credit_on_bills)}
      />
      <Row
        label="Money not yet on any fee"
        value={money(statement.summary.unallocated)}
      />
      <Row label="Where the account stands" value={closing.text} bold />
    </div>
  );
}
