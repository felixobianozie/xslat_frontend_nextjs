"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/payments/components/Paymentslist.tsx
//
// Every payment recorded, and a tab of money waiting to be placed on fees.
//
// All payments: search, filters and sorting work as on the student
// management page.
//   - The search (student name, student ID or receipt number) runs when its
//     button or Enter is pressed.
//   - The filters are ticked as a draft and applied together with Apply:
//     the date recorded (ready-made ranges), the method (including payments
//     marked as paid) and voided payments. With nothing ticked: every date,
//     every method, valid payments only.
//   - Sorting (newest, oldest, largest amount, student name) applies as soon
//     as it is picked.
// Each row names the student with their ID, current class and gender, so
// students with the same name can be told apart, and shows the receipt link
// (preview and print) and, while valid, a Void button.
//
// Unallocated: payments with money not yet on any fee, each leading to the
// student's account to place it or refund it.
//
// Both lists use the app's shared page size (NEXT_PUBLIC_PAGE_SIZE).
// ─────────────────────────────────────────

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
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
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import ReceiptPanel from "../../components/Receiptpanel";
import VoidPaymentButton from "../../components/Voidpaymentbutton";
import {
  armCode,
  formatDate,
  formatMoney,
  genderLabel,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  paymentMethodLabel,
  todayIso,
} from "../../fees";
import {
  useFeesApi,
  useFeesCurrency,
  usePayments,
  useUnallocated,
} from "../../hooks/Usefees";

type Tab = "all" | "unallocated";
type Sort = "newest" | "oldest" | "amount" | "name";

const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "amount", label: "Largest amount first" },
  { value: "name", label: "Name (A–Z)" },
];

type DateRange = "today" | "7" | "30" | "month";

const FILTER_GROUPS: FilterGroupConfig[] = [
  {
    key: "date",
    title: "Date recorded",
    mode: "single",
    options: [
      { label: "Today", value: "today" },
      { label: "Last 7 days", value: "7" },
      { label: "Last 30 days", value: "30" },
      { label: "This month", value: "month" },
    ],
  },
  {
    key: "method",
    title: "Method",
    mode: "single",
    options: [
      ...PAYMENT_METHODS.map((method) => ({
        label: PAYMENT_METHOD_LABELS[method],
        value: method,
      })),
      { label: PAYMENT_METHOD_LABELS.bulk, value: "bulk" },
    ],
  },
  {
    key: "voided",
    title: "Voided payments",
    mode: "single",
    options: [
      { label: "Voided only", value: "true" },
      { label: "Valid and voided", value: "all" },
    ],
  },
];

const NO_FILTERS: FilterValues = { date: [], method: [], voided: [] };

/** The first day of a ready-made range, as YYYY-MM-DD (it ends today). */
function rangeStart(range: DateRange): string {
  const today = todayIso();
  if (range === "today") return today;
  const [year, month, day] = today.split("-").map(Number);
  const start =
    range === "month"
      ? new Date(Date.UTC(year, month - 1, 1))
      : new Date(Date.UTC(year, month - 1, day - (Number(range) - 1)));
  return start.toISOString().slice(0, 10);
}

/** "ST/001 · JSS 1 A · Female" */
function studentDetails(payment: PaymentRecord): string {
  return [
    payment.student.public_id,
    payment.arm ? armCode(payment.arm) : "",
    genderLabel(payment.student.gender),
  ]
    .filter(Boolean)
    .join(" · ");
}

export default function PaymentsList() {
  const [tab, setTab] = useState<Tab>("all");
  const unallocatedCount = useUnallocated({ "page-size": 1 }).data?.count ?? 0;

  return (
    <FeesLayout
      title="Fees Payments"
      description="Every payment recorded, and money waiting to be placed."
    >
      <div role="tablist" className="flex gap-2">
        <TabButton active={tab === "all"} onClick={() => setTab("all")}>
          All payments
        </TabButton>
        <TabButton
          active={tab === "unallocated"}
          onClick={() => setTab("unallocated")}
        >
          Unallocated
          {unallocatedCount > 0 && (
            <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] text-white">
              {unallocatedCount}
            </span>
          )}
        </TabButton>
      </div>
      {tab === "all" ? <AllPayments /> : <Unallocated />}
    </FeesLayout>
  );
}

function AllPayments() {
  const currency = useFeesCurrency();
  const api = useFeesApi();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterValues>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("newest");
  const [sortOpen, setSortOpen] = useState(false);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(1);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const range = filters.date?.[0] as DateRange | undefined;
  const method = filters.method?.[0];
  const query = {
    "date-from": range ? rangeStart(range) : "",
    "date-to": range ? todayIso() : "",
    method: method && method !== "bulk" ? method : "",
    source: method === "bulk" ? "bulk" : "",
    voided: filters.voided?.[0] ?? "false",
    search,
    ordering: sort,
  };
  const payments = usePayments({ ...query, page, "page-size": PAGE_SIZE });

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  return (
    <section className="space-y-3">
      {/* pt-2 leaves room for the filter's reset badge on the button corner. */}
      <div className="flex flex-col gap-2 pt-2 lg:flex-row">
        <form
          onSubmit={handleSearch}
          role="search"
          aria-label="Search payments"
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
              placeholder="Search name, student ID or receipt…"
              aria-label="Search payments by student name, student ID or receipt number"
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
            groups={FILTER_GROUPS}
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
                sort !== "newest"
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
              label="Sort payments"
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
          <FeesButton
            onClick={() =>
              api
                .downloadCsv("payment/list/", query, "payments.csv")
                .catch((failure: Error) => toast.error(failure.message))
            }
          >
            <Download size={14} /> CSV
          </FeesButton>
        </div>
      </div>

      {payments.isPending ? (
        <LoadingBlock />
      ) : payments.isError ? (
        <LoadError error={payments.error} onRetry={() => payments.refetch()} />
      ) : payments.data.data.length === 0 ? (
        <EmptyState
          title="No payments"
          description="No payment matches this search and these filters."
        />
      ) : (
        <>
          <p className="text-xs text-slate-500">
            {payments.data.count} payments
          </p>
          <ul className="space-y-2">
            {payments.data.data.map((payment) => (
              <li
                key={payment.id}
                className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm"
              >
                <div className="min-w-0">
                  <p
                    className={`truncate text-sm font-semibold ${payment.voided ? "text-slate-400 line-through" : "text-slate-800"}`}
                  >
                    {personName(payment.student)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {studentDetails(payment)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatDate(payment.paid_on ?? payment.created_on)} ·{" "}
                    {paymentMethodLabel(payment.method, payment.source)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <p className="text-sm font-bold tabular-nums text-slate-800">
                    {formatMoney(payment.amount, currency)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReceiptId(payment.id)}
                    title="Preview and print the receipt"
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700"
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
          <Paginator
            currentPage={payments.data.current_page}
            totalPages={payments.data.total_pages}
            onPageChange={setPage}
          />
        </>
      )}
      {receiptId && (
        <ReceiptPanel
          paymentId={receiptId}
          onClose={() => setReceiptId(null)}
        />
      )}
    </section>
  );
}

function Unallocated() {
  const currency = useFeesCurrency();
  const [page, setPage] = useState(1);
  const payments = useUnallocated({ page, "page-size": PAGE_SIZE });

  if (payments.isPending) return <LoadingBlock />;
  if (payments.isError) {
    return (
      <LoadError error={payments.error} onRetry={() => payments.refetch()} />
    );
  }
  if (payments.data.data.length === 0) {
    return (
      <EmptyState
        title="Nothing waiting"
        description="Every payment received is on a fee."
      />
    );
  }

  return (
    <section className="space-y-2">
      <p className="text-xs text-slate-500">
        Advance payments and money beyond what was owed. Open the student&apos;s
        account to place it on a bill or refund it.
      </p>
      <ul className="space-y-2">
        {payments.data.data.map((payment) => (
          <li
            key={payment.id}
            className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-100 bg-white px-4 py-3 shadow-sm"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">
                {personName(payment.student)}
              </p>
              <p className="text-xs text-slate-500">
                {studentDetails(payment)}
              </p>
              <p className="text-xs text-slate-400">
                {payment.receipt_number} ·{" "}
                {formatDate(payment.paid_on ?? payment.created_on)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold tabular-nums text-amber-700">
                {formatMoney(payment.unallocated, currency)} waiting
              </span>
              <Link
                href={`/dashboard/fees/student?id=${payment.student.id}`}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Open account
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <Paginator
        currentPage={payments.data.current_page}
        totalPages={payments.data.total_pages}
        onPageChange={setPage}
      />
    </section>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? "bg-slate-800 text-white"
          : "bg-white text-slate-600 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}
