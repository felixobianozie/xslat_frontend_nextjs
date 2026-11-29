"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/reports/components/Reports.tsx
//
// The fees reports, each with its own CSV download and Print button:
//   - Cash book: what came in and went out over a day or range, by method
//     and by staff member, and every payment in it.
//   - Outstanding: what a term's classes and fees still owe, and arrears by
//     age.
//   - Audit: discounts, refunds, waivers and voids, with who and why.
// Students are named with their student ID and gender, so students with the
// same name can be told apart. Print prints the tab on screen.
// ─────────────────────────────────────────

import { useState, type ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import { termDisplayName } from "@/lib/Termname";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import TermPicker from "../../components/Termpicker";
import { INPUT_CLASSES } from "../../components/Sidepanel";
import { useFeesPrint } from "../../components/Printdocs";
import {
  armCode,
  CATEGORY_LABELS,
  formatDate,
  formatMoney,
  genderLabel,
  PAYMENT_METHOD_LABELS,
  todayIso,
} from "../../fees";
import {
  useAdjustments,
  useCollections,
  useFeesApi,
  useFeesCurrency,
  useOutstanding,
} from "../../hooks/Usefees";

type Tab = "cash" | "outstanding" | "audit";

const TABS: { key: Tab; label: string }[] = [
  { key: "cash", label: "Cash book" },
  { key: "outstanding", label: "Outstanding" },
  { key: "audit", label: "Audit" },
];

export default function Reports() {
  const [tab, setTab] = useState<Tab>("cash");
  const { ref, print } = useFeesPrint(
    () => `Fees ${TABS.find((item) => item.key === tab)?.label}`,
  );

  return (
    <FeesLayout
      title="Fees Reports"
      description="Takings, what is still owed and every adjustment."
    >
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === item.key
                ? "bg-slate-800 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div ref={ref}>
        {tab === "cash" && <CashBook onPrint={() => print()} />}
        {tab === "outstanding" && <Outstanding onPrint={() => print()} />}
        {tab === "audit" && <Audit onPrint={() => print()} />}
      </div>
    </FeesLayout>
  );
}

// ── Cash book ───────────────────────────────────────────────────────────────

function CashBook({ onPrint }: { onPrint: () => void }) {
  const api = useFeesApi();
  const [dateFrom, setDateFrom] = useState(todayIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const report = useCollections(dateFrom, dateTo);
  const data = report.data?.data;

  return (
    <div className="space-y-4">
      <DateRange
        dateFrom={dateFrom}
        dateTo={dateTo}
        onFrom={setDateFrom}
        onTo={setDateTo}
        onPrint={onPrint}
        onCsv={() =>
          api
            .downloadCsv(
              "report/collections/",
              { "date-from": dateFrom, "date-to": dateTo },
              `cash-book-${dateFrom}-to-${dateTo}.csv`,
            )
            .catch((failure: Error) => toast.error(failure.message))
        }
      />
      {report.isPending ? (
        <LoadingBlock />
      ) : report.isError ? (
        <LoadError error={report.error} onRetry={() => report.refetch()} />
      ) : (
        data && <CashBookBody data={data} />
      )}
    </div>
  );
}

function CashBookBody({ data }: { data: CollectionsReport }) {
  const money = (value: Money | number) => formatMoney(value, data.currency);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Received" value={money(data.totals.received)} />
        <Figure label="Refunded" value={money(data.totals.refunded)} />
        <Figure label="Net" value={money(data.totals.net)} />
        <Figure label="Payments" value={String(data.totals.payments)} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Card title="By method">
          <Lines
            lines={data.by_method.map((line) => [
              PAYMENT_METHOD_LABELS[line.method],
              money(line.amount),
            ])}
            empty="Nothing received."
          />
        </Card>
        <Card title="By staff member">
          <Lines
            lines={data.by_recorder.map((line) => [
              line.recorded_by,
              money(line.amount),
            ])}
            empty="Nothing received."
          />
        </Card>
      </div>

      <Card title="Payments">
        <Table
          head={["Receipt", "Student", "Method", "Recorded by", "Amount"]}
          numeric={[4]}
          empty="No payments in this range."
          rows={data.payments.map((payment) => [
            payment.receipt_number,
            <StudentName key="student" student={payment.student} />,
            PAYMENT_METHOD_LABELS[payment.method ?? payment.source],
            payment.recorded_by ?? "—",
            money(payment.amount),
          ])}
        />
      </Card>
    </div>
  );
}

// ── Outstanding ─────────────────────────────────────────────────────────────

function Outstanding({ onPrint }: { onPrint: () => void }) {
  const api = useFeesApi();
  const [termId, setTermId] = useState<string | undefined>();
  const report = useOutstanding(termId);
  const data = report.data?.data;

  function csv(rows: "arms" | "fees") {
    api
      .downloadCsv(
        "report/outstanding/",
        { "term-id": termId, rows: rows === "fees" ? "fees" : undefined },
        `outstanding-by-${rows === "fees" ? "fee" : "class"}.csv`,
      )
      .catch((failure: Error) => toast.error(failure.message));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* The shared picker stacks its two dropdowns and adds a bottom
            margin; here they share one line and sit level with the buttons. */}
        <div className="min-w-0 sm:flex-1 *:mb-0 *:flex-row">
          <TermPicker onChange={(id) => setTermId(id)} />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          {/* On a phone the labels shorten to fit a third of the line; the
              download icon shows they are CSV. */}
          <FeesButton onClick={() => csv("arms")}>
            <Download size={14} />
            <span>
              <span className="sr-only sm:not-sr-only">CSV </span>
              <span className="sm:hidden">By class</span>
              <span className="hidden sm:inline">by class</span>
            </span>
          </FeesButton>
          <FeesButton onClick={() => csv("fees")}>
            <Download size={14} />
            <span>
              <span className="sr-only sm:not-sr-only">CSV </span>
              <span className="sm:hidden">By fee</span>
              <span className="hidden sm:inline">by fee</span>
            </span>
          </FeesButton>
          <FeesButton onClick={onPrint}>
            <Printer size={14} /> Print
          </FeesButton>
        </div>
      </div>
      {report.isPending ? (
        <LoadingBlock />
      ) : report.isError ? (
        <LoadError error={report.error} onRetry={() => report.refetch()} />
      ) : (
        data && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Figure
                label="Owed this term"
                value={formatMoney(
                  data.arrears_by_age.this_term,
                  data.currency,
                )}
              />
              <Figure
                label="Owed from last term"
                value={formatMoney(
                  data.arrears_by_age.last_term,
                  data.currency,
                )}
              />
              <Figure
                label="Owed from older terms"
                value={formatMoney(data.arrears_by_age.older, data.currency)}
              />
            </div>
            <Card title="By class">
              <Table
                head={["Class", "Students", "Charged", "Collected", "Owed"]}
                numeric={[1, 2, 3, 4]}
                empty="No classes this term."
                rows={data.by_arm.map((row) => [
                  row.arm ? armCode(row.arm) : "No class",
                  String(row.students),
                  formatMoney(row.charged, data.currency),
                  formatMoney(row.collected, data.currency),
                  formatMoney(row.outstanding, data.currency),
                ])}
              />
            </Card>
            <Card title="By fee">
              <Table
                head={[
                  "Fee",
                  "Category",
                  "Billed",
                  "Discounts",
                  "Paid",
                  "Owed",
                ]}
                numeric={[2, 3, 4, 5]}
                empty="No fees this term."
                rows={data.by_fee.map((row) => [
                  row.fee,
                  CATEGORY_LABELS[row.category],
                  formatMoney(row.billed, data.currency),
                  formatMoney(row.discounts, data.currency),
                  formatMoney(row.paid, data.currency),
                  formatMoney(row.owed, data.currency),
                ])}
              />
            </Card>
          </div>
        )
      )}
    </div>
  );
}

// ── Audit ───────────────────────────────────────────────────────────────────

const VOID_LABELS: Record<AdjustmentsReport["voids"][number]["type"], string> =
  {
    payment: "Payment",
    refund: "Refund",
    waiver: "Waiver",
    discount: "Discount",
    credit_transfer: "Credit move",
  };

/** "First Term · 2026/2027" */
const termWithSession = (term: string, session: string) =>
  `${termDisplayName(term)} · ${session}`;

function Audit({ onPrint }: { onPrint: () => void }) {
  const api = useFeesApi();
  const [dateFrom, setDateFrom] = useState(todayIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const report = useAdjustments(dateFrom, dateTo);
  const currency = useFeesCurrency();
  const data = report.data?.data;
  const money = (value: Money | null) =>
    value ? formatMoney(value, currency) : "—";

  return (
    <div className="space-y-4">
      <DateRange
        dateFrom={dateFrom}
        dateTo={dateTo}
        onFrom={setDateFrom}
        onTo={setDateTo}
        onPrint={onPrint}
        onCsv={() =>
          api
            .downloadCsv(
              "report/adjustments/",
              { "date-from": dateFrom, "date-to": dateTo },
              `audit-${dateFrom}-to-${dateTo}.csv`,
            )
            .catch((failure: Error) => toast.error(failure.message))
        }
      />
      {report.isPending ? (
        <LoadingBlock />
      ) : report.isError ? (
        <LoadError error={report.error} onRetry={() => report.refetch()} />
      ) : (
        data && (
          <div className="space-y-4">
            <Card title="Discounts granted">
              <Table
                head={["Date", "Student", "Fee", "Amount", "Reason", "By"]}
                empty="Nothing in this range."
                rows={data.discounts.map((row) => [
                  formatDate(row.on),
                  <StudentName key="student" student={row.student} />,
                  `${row.fee} (${termWithSession(row.term, row.session)})${row.voided ? " · later voided" : ""}`,
                  money(row.amount),
                  row.reason,
                  row.granted_by,
                ])}
              />
            </Card>
            <Card title="Refunds">
              <Table
                head={["Date", "Student", "Amount", "Reason", "By"]}
                empty="Nothing in this range."
                rows={data.refunds.map((row) => [
                  formatDate(row.on),
                  <StudentName key="student" student={row.student} />,
                  `${money(row.amount)}${row.voided ? " · voided" : ""}`,
                  row.reason,
                  row.recorded_by ?? "—",
                ])}
              />
            </Card>
            <Card title="Restriction waivers">
              <Table
                head={["Date", "Student", "Term", "Reason", "Until", "By"]}
                empty="Nothing in this range."
                rows={data.waivers.map((row) => [
                  formatDate(row.on),
                  <StudentName key="student" student={row.student} />,
                  termWithSession(row.term, row.session),
                  `${row.reason}${row.voided ? " · withdrawn" : ""}`,
                  row.expires_on
                    ? formatDate(row.expires_on)
                    : "Withdrawn by hand",
                  row.granted_by ?? "—",
                ])}
              />
            </Card>
            <Card title="Voids">
              <Table
                head={["Date", "What", "Amount", "Reason", "By"]}
                empty="Nothing in this range."
                rows={data.voids.map((row) => [
                  formatDate(row.on),
                  VOID_LABELS[row.type],
                  money(row.amount),
                  row.reason,
                  row.voided_by,
                ])}
              />
            </Card>
          </div>
        )
      )}
    </div>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────────────

/** "Ada Obi · ST/001 · Female", with the ID and gender lighter. */
function StudentName({ student }: { student: FeesStudentBrief }) {
  const details = [student.public_id, genderLabel(student.gender)].filter(
    Boolean,
  );
  return (
    <span>
      {personName(student)}
      {details.length > 0 && (
        <span className="text-slate-400"> · {details.join(" · ")}</span>
      )}
    </span>
  );
}

function DateRange({
  dateFrom,
  dateTo,
  onFrom,
  onTo,
  onCsv,
  onPrint,
}: {
  dateFrom: string;
  dateTo: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onCsv: () => void;
  onPrint: () => void;
}) {
  // Dates on the left and buttons on the right, level with the date boxes.
  // On a phone the dates share one line and the buttons share the next.
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <label className="space-y-1 text-xs font-semibold text-slate-500">
          <span>From</span>
          <input
            type="date"
            value={dateFrom}
            max={dateTo}
            onChange={(e) => onFrom(e.target.value)}
            className={INPUT_CLASSES}
          />
        </label>
        <label className="space-y-1 text-xs font-semibold text-slate-500">
          <span>To</span>
          <input
            type="date"
            value={dateTo}
            min={dateFrom}
            onChange={(e) => onTo(e.target.value)}
            className={INPUT_CLASSES}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <FeesButton onClick={onCsv}>
          <Download size={14} /> CSV
        </FeesButton>
        <FeesButton onClick={onPrint}>
          <Printer size={14} /> Print
        </FeesButton>
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 wrap-break-word text-base font-bold tabular-nums text-slate-800 sm:text-lg">
        {value}
      </p>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <h2 className="mb-2 text-xs font-semibold text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

function Lines({ lines, empty }: { lines: [string, string][]; empty: string }) {
  if (lines.length === 0)
    return <p className="text-xs text-slate-400">{empty}</p>;
  return (
    <ul className="divide-y divide-slate-50 text-xs">
      {lines.map(([label, value]) => (
        <li key={label} className="flex justify-between py-1.5">
          <span className="text-slate-600">{label}</span>
          <span className="font-semibold text-slate-700">{value}</span>
        </li>
      ))}
    </ul>
  );
}

/** A report table. `numeric` lists the columns aligned right (amounts). */
function Table({
  head,
  rows,
  empty,
  numeric = [],
}: {
  head: string[];
  rows: ReactNode[][];
  empty: string;
  numeric?: number[];
}) {
  if (rows.length === 0)
    return <p className="text-xs text-slate-400">{empty}</p>;
  const align = (index: number) =>
    numeric.includes(index) ? "text-right" : "";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140 text-left text-xs">
        <thead className="text-slate-400">
          <tr>
            {head.map((cell, index) => (
              <th key={cell} className={`py-1 font-medium ${align(index)}`}>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50 text-slate-700">
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className={`py-1.5 ${align(cellIndex)}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
