"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/debtors/components/Debtorslist.tsx
//
// Students who owe for a term, largest debt first, across the school or one
// class. Filters: class, standing, arrears from earlier terms, a minimum
// amount and a name or ID search. Students can be selected for Mark as paid;
// invoices print per student or for a whole class; the list downloads as CSV.
// ─────────────────────────────────────────

import { useState } from "react";
import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { toast } from "react-toastify";
import EmptyState from "@/app/dashboard/components/Emptystate";
import Paginator from "@/app/dashboard/components/Paginator";
import { personName } from "@/lib/Personname";
import { useStructureArms } from "@/app/dashboard/configurations/hooks/Usestructure";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import TermPicker from "../../components/Termpicker";
import { useInvoicePrinter } from "../../components/Invoiceprinter";
import { INPUT_CLASSES } from "../../components/Sidepanel";
import MarkPaidModal from "../../arm/components/Markpaidmodal";
import { BILL_STATUS_LABELS, formatMoney, isPositive } from "../../fees";
import { useBills, useFeesApi, useFeesCurrency } from "../../hooks/Usefees";
import { useCurrentTerm } from "@/app/dashboard/configurations/hooks/Usecurrentterm";

export default function DebtorsList() {
  const currency = useFeesCurrency();
  const api = useFeesApi();
  const invoices = useInvoicePrinter();
  const { currentTerm } = useCurrentTerm();
  const [termId, setTermId] = useState<string | undefined>();
  const [armId, setArmId] = useState("");
  const [status, setStatus] = useState("unpaid,partial");
  const [hasArrears, setHasArrears] = useState(false);
  const [minOwed, setMinOwed] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Map<string, FeesStudentBrief>>(
    new Map(),
  );
  const [markingPaid, setMarkingPaid] = useState(false);
  const arms = useStructureArms(termId ?? currentTerm?.id);
  const money = (value: Money) => formatMoney(value, currency);

  const filters = {
    "term-id": termId,
    "arm-id": armId,
    status,
    "has-arrears": hasArrears ? "true" : "",
    "min-owed": minOwed,
    search,
  };
  const bills = useBills({ ...filters, page });

  function change(update: () => void) {
    update();
    setPage(1);
  }

  function toggle(student: FeesStudentBrief) {
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(student.id)) next.delete(student.id);
      else next.set(student.id, student);
      return next;
    });
  }

  return (
    <FeesLayout
      title="Debtors"
      description="Students who still owe, largest debt first."
      actions={
        <>
          {armId && (
            <FeesButton
              onClick={() =>
                invoices.printInvoices({ "arm-id": armId, "term-id": termId })
              }
              disabled={invoices.loading}
            >
              <Printer size={14} /> Class invoices
            </FeesButton>
          )}
          <FeesButton
            onClick={() =>
              api
                .downloadCsv("bill/list/", filters, "debtors.csv")
                .catch((failure: Error) => toast.error(failure.message))
            }
          >
            <Download size={14} /> CSV
          </FeesButton>
        </>
      }
    >
      <TermPicker
        onChange={(id) =>
          change(() => {
            setTermId(id);
            setArmId("");
          })
        }
      />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <input
          value={search}
          onChange={(event) => change(() => setSearch(event.target.value))}
          placeholder="Name or student ID"
          aria-label="Search students"
          className={INPUT_CLASSES}
        />
        <select
          value={armId}
          onChange={(event) => change(() => setArmId(event.target.value))}
          aria-label="Class"
          className={INPUT_CLASSES}
        >
          <option value="">All classes</option>
          {(arms.data?.data ?? []).map((arm) => (
            <option key={arm.id} value={arm.id}>
              {arm.level.name} {arm.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(event) => change(() => setStatus(event.target.value))}
          aria-label="Standing"
          className={INPUT_CLASSES}
        >
          <option value="unpaid,partial">Owing (any)</option>
          <option value="unpaid">Nothing paid</option>
          <option value="partial">Part-paid</option>
          <option value="paid,credit">Paid or in credit</option>
          <option value="">Everyone</option>
        </select>
        <input
          type="number"
          min="0"
          value={minOwed}
          onChange={(event) => change(() => setMinOwed(event.target.value))}
          placeholder="Owing at least"
          aria-label="Owing at least"
          className={INPUT_CLASSES}
        />
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <input
            type="checkbox"
            checked={hasArrears}
            onChange={(event) =>
              change(() => setHasArrears(event.target.checked))
            }
            className="h-4 w-4 accent-violet-600"
          />
          Also owe from earlier terms
        </label>
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs text-violet-800">
          {selected.size} selected
          <FeesButton tone="primary" onClick={() => setMarkingPaid(true)}>
            Mark as paid
          </FeesButton>
          <button
            type="button"
            onClick={() => setSelected(new Map())}
            className="font-semibold"
          >
            Clear
          </button>
        </div>
      )}

      {bills.isPending ? (
        <LoadingBlock />
      ) : bills.isError ? (
        <LoadError error={bills.error} onRetry={() => bills.refetch()} />
      ) : bills.data.data.length === 0 ? (
        <EmptyState
          title="No one matches"
          description="No student matches these filters."
        />
      ) : (
        <>
          <p className="text-xs text-slate-500">{bills.data.count} students</p>
          <ul className="space-y-2">
            {bills.data.data.map((bill) => (
              <li
                key={bill.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm"
              >
                <input
                  type="checkbox"
                  checked={selected.has(bill.student.id)}
                  onChange={() => toggle(bill.student)}
                  aria-label={`Select ${personName(bill.student)}`}
                  className="h-4 w-4 accent-violet-600"
                />
                <Link
                  href={`/dashboard/fees/student?id=${bill.student.id}`}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate text-sm font-semibold text-slate-800 hover:text-violet-700">
                    {personName(bill.student)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {bill.student.public_id}
                    {bill.arm && ` · ${bill.arm.level} ${bill.arm.name}`} ·{" "}
                    {BILL_STATUS_LABELS[bill.status]}
                  </p>
                </Link>
                <div className="text-right text-xs">
                  <p className="text-sm font-bold text-rose-700">
                    {money(bill.owed)}
                  </p>
                  {isPositive(bill.arrears) && (
                    <p className="text-amber-700">
                      + {money(bill.arrears)} arrears
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    invoices.printInvoices({
                      "student-id": bill.student.id,
                      "term-id": bill.term.id,
                    })
                  }
                  aria-label={`Print invoice for ${personName(bill.student)}`}
                  className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Printer size={14} />
                </button>
              </li>
            ))}
          </ul>
          <Paginator
            currentPage={bills.data.current_page}
            totalPages={bills.data.total_pages}
            onPageChange={setPage}
          />
        </>
      )}

      {markingPaid && (
        <MarkPaidModal
          students={[...selected.values()]}
          currency={currency}
          onClose={() => {
            setMarkingPaid(false);
            setSelected(new Map());
          }}
        />
      )}
      {invoices.target}
    </FeesLayout>
  );
}
