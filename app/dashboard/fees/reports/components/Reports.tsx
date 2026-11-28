"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/reports/components/Reports.tsx
//
// The fees reports, each printable and downloadable as CSV:
//   - Cash book: what came in and went out over a day or range, by method
//     and by staff member. "Close the day" compares the cash counted at the
//     counter with the cash the system recorded.
//   - Outstanding: what a term's classes and fees still owe, and arrears by
//     age.
//   - Audit: discounts, refunds, waivers and voids, with who and why.
// ─────────────────────────────────────────

import { useState, type ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import TermPicker from "../../components/Termpicker";
import { INPUT_CLASSES } from "../../components/Sidepanel";
import { useFeesPrint } from "../../components/Printdocs";
import {
  CATEGORY_LABELS,
  formatDate,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  todayIso,
  toAmount,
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
      title="Reports"
      description="Takings, what is still owed and every adjustment."
      actions={
        <FeesButton onClick={() => print()}>
          <Printer size={14} /> Print
        </FeesButton>
      }
    >
      <div role="tablist" className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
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
        {tab === "cash" && <CashBook />}
        {tab === "outstanding" && <Outstanding />}
        {tab === "audit" && <Audit />}
      </div>
    </FeesLayout>
  );
}

// ── Cash book ───────────────────────────────────────────────────────────────

function CashBook() {
  const api = useFeesApi();
  const [dateFrom, setDateFrom] = useState(todayIso);
  const [dateTo, setDateTo] = useState(todayIso);
  const [counted, setCounted] = useState("");
  const report = useCollections(dateFrom, dateTo);
  const data = report.data?.data;

  return (
    <div className="space-y-4">
      <DateRange
        dateFrom={dateFrom}
        dateTo={dateTo}
        onFrom={setDateFrom}
        onTo={setDateTo}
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
        data && (
          <CashBookBody data={data} counted={counted} onCounted={setCounted} />
        )
      )}
    </div>
  );
}

function CashBookBody({
  data,
  counted,
  onCounted,
}: {
  data: CollectionsReport;
  counted: string;
  onCounted: (value: string) => void;
}) {
  const money = (value: Money | number) => formatMoney(value, data.currency);
  const cash =
    data.by_method.find((line) => line.method === "cash")?.amount ?? "0";
  // The officer's count against the system's cash: the day's variance.
  const difference = counted === "" ? null : Number(counted) - toAmount(cash);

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

      <Card title="Close the day">
        <p className="text-xs text-slate-500">
          Count the cash in hand and enter it to compare with the {money(cash)}{" "}
          of cash payments recorded.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="number"
            min="0"
            step="0.01"
            value={counted}
            onChange={(event) => onCounted(event.target.value)}
            placeholder="Cash counted"
            aria-label="Cash counted"
            className={`${INPUT_CLASSES} max-w-48`}
          />
          {difference !== null && (
            <p
              className={`text-sm font-bold ${
                difference === 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {difference === 0
                ? "Balanced"
                : difference > 0
                  ? `${money(difference)} over`
                  : `${money(-difference)} short`}
            </p>
          )}
        </div>
      </Card>

      <Card title="Payments">
        {data.payments.length === 0 ? (
          <p className="text-xs text-slate-400">No payments in this range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-140 text-left text-xs">
              <thead className="text-slate-400">
                <tr>
                  <th className="py-1 font-medium">Receipt</th>
                  <th className="py-1 font-medium">Student</th>
                  <th className="py-1 font-medium">Method</th>
                  <th className="py-1 font-medium">Recorded by</th>
                  <th className="py-1 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700">
                {data.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="py-1.5">{payment.receipt_number}</td>
                    <td className="py-1.5">{personName(payment.student)}</td>
                    <td className="py-1.5">
                      {PAYMENT_METHOD_LABELS[payment.method ?? payment.source]}
                    </td>
                    <td className="py-1.5">{payment.recorded_by ?? "—"}</td>
                    <td className="py-1.5 text-right">
                      {money(payment.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// ── Outstanding ─────────────────────────────────────────────────────────────

function Outstanding() {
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
      <div className="flex flex-wrap items-center gap-2">
        <TermPicker onChange={(id) => setTermId(id)} />
        <FeesButton onClick={() => csv("arms")}>
          <Download size={14} /> CSV by class
        </FeesButton>
        <FeesButton onClick={() => csv("fees")}>
          <Download size={14} /> CSV by fee
        </FeesButton>
      </div>
      {report.isPending ? (
        <LoadingBlock />
      ) : report.isError ? (
        <LoadError error={report.error} onRetry={() => report.refetch()} />
      ) : (
        data && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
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
                rows={data.by_arm.map((row) => [
                  row.arm ? `${row.arm.level} ${row.arm.name}` : "No class",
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

function Audit() {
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
                rows={data.discounts.map((row) => [
                  formatDate(row.on),
                  personName(row.student),
                  `${row.fee} (${row.term})${row.voided ? " · later voided" : ""}`,
                  money(row.amount),
                  row.reason,
                  row.granted_by,
                ])}
              />
            </Card>
            <Card title="Refunds">
              <Table
                head={["Date", "Student", "Amount", "Reason", "By"]}
                rows={data.refunds.map((row) => [
                  formatDate(row.on),
                  personName(row.student),
                  `${money(row.amount)}${row.voided ? " · voided" : ""}`,
                  row.reason,
                  row.recorded_by ?? "—",
                ])}
              />
            </Card>
            <Card title="Restriction waivers">
              <Table
                head={["Date", "Student", "Term", "Reason", "Until", "By"]}
                rows={data.waivers.map((row) => [
                  formatDate(row.on),
                  personName(row.student),
                  row.term,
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

function DateRange({
  dateFrom,
  dateTo,
  onFrom,
  onTo,
  onCsv,
}: {
  dateFrom: string;
  dateTo: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onCsv: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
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
      <FeesButton onClick={onCsv}>
        <Download size={14} /> CSV
      </FeesButton>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 truncate text-lg font-bold text-slate-800">{value}</p>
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

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  if (rows.length === 0)
    return <p className="text-xs text-slate-400">Nothing in this range.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140 text-left text-xs">
        <thead className="text-slate-400">
          <tr>
            {head.map((cell) => (
              <th key={cell} className="py-1 font-medium">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50 text-slate-700">
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="py-1.5">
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
