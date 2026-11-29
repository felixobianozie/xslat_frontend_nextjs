"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/debtors/components/Debtorslist.tsx
//
// Students who owe for a term, largest debt first, across the school or one
// class. Search, filters and sorting work as on the student management page:
//   - the search (name or student ID) runs when its button or Enter is
//     pressed;
//   - the filters are ticked as a draft and applied together with Apply:
//     class, standing (with nothing ticked, everyone who owes), owing from
//     earlier terms too, and how much is owed;
//   - sorting (most owed first, or by name) applies as soon as it is picked.
// Each page holds the app's shared page size (NEXT_PUBLIC_PAGE_SIZE).
// A link can open the list already filtered: ?arm= (a class, or "none" for
// bills with no class), ?term= and ?standing= (comma-separated), as the fees
// overview's "No class" card does.
// Students can be selected for Mark as paid; invoices print per student or
// for the filtered class; the list downloads as CSV.
// ─────────────────────────────────────────

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Check, Download, Printer, Search, X } from "lucide-react";
import { toast } from "react-toastify";
import EmptyState from "@/app/dashboard/components/Emptystate";
import Paginator, { PAGE_SIZE } from "@/app/dashboard/components/Paginator";
import DropdownPanel from "@/app/dashboard/components/Dropdownpanel";
import FilterPanel, {
  type FilterGroupConfig,
  type FilterValues,
} from "@/app/dashboard/components/Filterpanel";
import { personName } from "@/lib/Personname";
import { useStructureArms } from "@/app/dashboard/configurations/hooks/Usestructure";
import { useCurrentTerm } from "@/app/dashboard/configurations/hooks/Usecurrentterm";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import TermPicker from "../../components/Termpicker";
import { useInvoicePrinter } from "../../components/Invoiceprinter";
import MarkPaidModal from "../../arm/components/Markpaidmodal";
import {
  armCode,
  BILL_STATUS_LABELS,
  classArmCode,
  formatMoney,
  genderLabel,
  isPositive,
} from "../../fees";
import { useBills, useFeesApi, useFeesCurrency } from "../../hooks/Usefees";

type Sort = "owed" | "name";

const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: "owed", label: "Most owed first" },
  { value: "name", label: "Name (A–Z)" },
];

const NO_FILTERS: FilterValues = {
  arm: [],
  standing: [],
  arrears: [],
  owing: [],
};

/** Standing with nothing ticked: everyone who owes. */
const OWING = "unpaid,partial";

export default function DebtorsList() {
  const currency = useFeesCurrency();
  const api = useFeesApi();
  const invoices = useInvoicePrinter();
  const { currentTerm } = useCurrentTerm();
  const params = useSearchParams();
  const linkedTerm = params.get("term") ?? undefined;
  const [termId, setTermId] = useState<string | undefined>(linkedTerm);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterValues>(() => ({
    ...NO_FILTERS,
    arm: params.get("arm") ? [params.get("arm")!] : [],
    standing: params.get("standing")?.split(",").filter(Boolean) ?? [],
  }));
  const [sort, setSort] = useState<Sort>("owed");
  const [sortOpen, setSortOpen] = useState(false);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Map<string, FeesStudentBrief>>(
    new Map(),
  );
  const [markingPaid, setMarkingPaid] = useState(false);
  const arms = useStructureArms(termId ?? currentTerm?.id);
  const money = (value: Money) => formatMoney(value, currency);

  const filterGroups: FilterGroupConfig[] = [
    {
      key: "arm",
      title: "Class",
      mode: "single",
      options: [
        ...(arms.data?.data ?? []).map((arm) => ({
          label: classArmCode(arm),
          value: arm.id,
        })),
        { label: "No class", value: "none" },
      ],
    },
    {
      key: "standing",
      title: "Standing",
      mode: "multi",
      options: [
        { label: "Nothing paid", value: "unpaid" },
        { label: "Part-paid", value: "partial" },
        { label: "Fully paid", value: "paid" },
        { label: "In credit", value: "credit" },
      ],
    },
    {
      key: "arrears",
      title: "Earlier terms",
      mode: "single",
      options: [{ label: "Also owe from earlier terms", value: "true" }],
    },
    {
      key: "owing",
      title: "Amount owed",
      mode: "single",
      options: [
        {
          label: `Owing ${formatMoney(10000, currency)} or more`,
          value: "10000",
        },
        {
          label: `Owing ${formatMoney(50000, currency)} or more`,
          value: "50000",
        },
        {
          label: `Owing ${formatMoney(100000, currency)} or more`,
          value: "100000",
        },
      ],
    },
  ];

  const armId = filters.arm?.[0] ?? "";
  const query = {
    "term-id": termId,
    "arm-id": armId,
    status: filters.standing?.length ? filters.standing.join(",") : OWING,
    "has-arrears": filters.arrears?.[0] ?? "",
    "min-owed": filters.owing?.[0] ?? "",
    search,
    ordering: sort,
  };
  const bills = useBills({ ...query, page, "page-size": PAGE_SIZE });

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(searchInput.trim());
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
      title="Fees Debtors"
      description="Students who still owe, largest debt first."
      actions={
        <>
          {armId && armId !== "none" && (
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
                .downloadCsv("bill/list/", query, "debtors.csv")
                .catch((failure: Error) => toast.error(failure.message))
            }
          >
            <Download size={14} /> CSV
          </FeesButton>
        </>
      }
    >
      <TermPicker
        initialTermId={linkedTerm}
        onChange={(id) => {
          setTermId(id);
          setFilters((current) => ({ ...current, arm: [] }));
          setPage(1);
        }}
      />

      {/* pt-2 leaves room for the filter's reset badge on the button corner. */}
      <div className="flex flex-col gap-2 pt-2 lg:flex-row">
        <form
          onSubmit={handleSearch}
          role="search"
          aria-label="Search debtors"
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
                  setPage(1);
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
            groups={filterGroups}
            applied={filters}
            onApply={(values) => {
              setFilters(values);
              setPage(1);
            }}
            onReset={() => {
              setFilters(NO_FILTERS);
              setPage(1);
            }}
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
              label="Sort debtors"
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
                        setPage(1);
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

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs text-violet-800">
          {selected.size} selected
          <FeesButton tone="primary" onClick={() => setMarkingPaid(true)}>
            Mark as paid
          </FeesButton>
          <button
            type="button"
            onClick={() => setSelected(new Map())}
            className="cursor-pointer font-semibold"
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
            {bills.data.data.map((bill) => {
              const details = [
                bill.student.public_id,
                bill.arm ? armCode(bill.arm) : "",
                genderLabel(bill.student.gender),
                BILL_STATUS_LABELS[bill.status],
              ].filter(Boolean);
              return (
                <li
                  key={bill.id}
                  className="relative flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm"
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
                      {details.join(" · ")}
                    </p>
                  </Link>
                  <div className="text-right text-xs">
                    <p className="text-sm font-bold tabular-nums text-rose-700">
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
                    title="Print invoice"
                    className="cursor-pointer rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Printer size={14} />
                  </button>
                </li>
              );
            })}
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
