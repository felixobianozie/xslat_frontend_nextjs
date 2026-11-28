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

import { useRef, type ReactNode } from "react";
import { useReactToPrint } from "react-to-print";
import { personName } from "@/lib/Personname";
import { formatDate, formatMoney, paymentMethodLabel } from "../fees";

const FEES_PRINT_STYLE = `
  @page { size: auto; margin: 14mm 12mm; }
`;

/** A hidden print target and the function that prints it. */
export function useFeesPrint(documentTitle: () => string) {
  const ref = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({
    contentRef: ref,
    documentTitle,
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
          <span className="font-semibold">Class:</span> {arm.level} {arm.name}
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
            title={`FEE INVOICE: ${invoices.term.name} ${invoices.term.session}`}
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
              label={`Arrears: ${arrear.term.name} ${arrear.term.session}`}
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

export function StatementDocument({ statement }: { statement: FeeStatement }) {
  const currency = statement.school.currency;
  return (
    <div>
      <SchoolHeading school={statement.school} title="STATEMENT OF ACCOUNT" />
      <StudentLines
        student={statement.student}
        arm={statement.bills.at(-1)?.arm ?? null}
      />
      <table className="mb-3 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1">Date</th>
            <th className="py-1">Details</th>
            <th className="py-1 text-right">Amount</th>
            <th className="py-1 text-right">Balance</th>
          </tr>
        </thead>
        <tbody>
          {statement.events.map((event, index) => (
            <tr
              key={index}
              className={`border-b border-black/30 ${event.voided ? "line-through" : ""}`}
            >
              <td className="py-1">{formatDate(event.date)}</td>
              <td className="py-1">
                {event.description}
                {event.voided && " (voided)"}
              </td>
              <td className="py-1 text-right">
                {event.amount ? formatMoney(event.amount, currency) : ""}
              </td>
              <td className="py-1 text-right">
                {formatMoney(event.balance, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Row label="Owed" value={formatMoney(statement.summary.owed, currency)} />
      <Row
        label="Credit on bills"
        value={formatMoney(statement.summary.credit_on_bills, currency)}
      />
      <Row
        label="Money not yet on any fee"
        value={formatMoney(statement.summary.unallocated, currency)}
      />
      <Row
        label="Balance"
        value={formatMoney(statement.summary.balance, currency)}
        bold
      />
    </div>
  );
}
