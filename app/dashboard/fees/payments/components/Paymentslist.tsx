"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/payments/components/Paymentslist.tsx
//
// Every payment recorded, newest first, filtered by date (when recorded),
// method and whether voided; each opens its receipt (print, void). The
// Unallocated tab lists payments with money not yet on any fee, so none is
// forgotten: each leads to the student's account to place it or refund it.
// ─────────────────────────────────────────

import { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { toast } from "react-toastify";
import EmptyState from "@/app/dashboard/components/Emptystate";
import Paginator from "@/app/dashboard/components/Paginator";
import { personName } from "@/lib/Personname";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import ReceiptPanel from "../../components/Receiptpanel";
import { INPUT_CLASSES } from "../../components/Sidepanel";
import {
  formatDate,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  paymentMethodLabel,
} from "../../fees";
import {
  useFeesApi,
  useFeesCurrency,
  usePayments,
  useUnallocated,
} from "../../hooks/Usefees";

type Tab = "all" | "unallocated";

export default function PaymentsList() {
  const [tab, setTab] = useState<Tab>("all");
  const unallocatedCount = useUnallocated({ "page-size": 1 }).data?.count ?? 0;

  return (
    <FeesLayout
      title="Payments"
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
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [method, setMethod] = useState("");
  const [voided, setVoided] = useState("false");
  const [page, setPage] = useState(1);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const filters = { "date-from": dateFrom, "date-to": dateTo, method, voided };
  const payments = usePayments({ ...filters, page });

  function change(update: () => void) {
    update();
    setPage(1);
  }

  return (
    <section className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Filter label="From">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => change(() => setDateFrom(e.target.value))}
            className={INPUT_CLASSES}
          />
        </Filter>
        <Filter label="To">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => change(() => setDateTo(e.target.value))}
            className={INPUT_CLASSES}
          />
        </Filter>
        <Filter label="Method">
          <select
            value={method}
            onChange={(e) => change(() => setMethod(e.target.value))}
            className={INPUT_CLASSES}
          >
            <option value="">All</option>
            {PAYMENT_METHODS.map((option) => (
              <option key={option} value={option}>
                {PAYMENT_METHOD_LABELS[option]}
              </option>
            ))}
          </select>
        </Filter>
        <Filter label="Show">
          <select
            value={voided}
            onChange={(e) => change(() => setVoided(e.target.value))}
            className={INPUT_CLASSES}
          >
            <option value="false">Valid payments</option>
            <option value="true">Voided payments</option>
            <option value="all">Both</option>
          </select>
        </Filter>
        <div className="flex items-end">
          <FeesButton
            onClick={() =>
              api
                .downloadCsv("payment/list/", filters, "payments.csv")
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
          description="No payment matches these filters."
        />
      ) : (
        <>
          <ul className="space-y-2">
            {payments.data.data.map((payment) => (
              <li key={payment.id}>
                <button
                  type="button"
                  onClick={() => setReceiptId(payment.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white px-4 py-3 text-left shadow-sm hover:border-violet-200"
                >
                  <div className="min-w-0">
                    <p
                      className={`truncate text-sm font-semibold ${payment.voided ? "text-slate-400 line-through" : "text-slate-800"}`}
                    >
                      {personName(payment.student)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {payment.receipt_number} ·{" "}
                      {formatDate(payment.paid_on ?? payment.created_on)} ·{" "}
                      {paymentMethodLabel(payment.method, payment.source)}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-slate-800">
                    {formatMoney(payment.amount, currency)}
                  </p>
                </button>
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
          allowVoid
          onClose={() => setReceiptId(null)}
        />
      )}
    </section>
  );
}

function Unallocated() {
  const currency = useFeesCurrency();
  const [page, setPage] = useState(1);
  const payments = useUnallocated({ page });

  if (payments.isPending) return <LoadingBlock />;
  if (payments.isError)
    return (
      <LoadError error={payments.error} onRetry={() => payments.refetch()} />
    );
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
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-100 bg-white px-4 py-3 shadow-sm"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">
                {personName(payment.student)}
              </p>
              <p className="text-xs text-slate-400">
                {payment.receipt_number} ·{" "}
                {formatDate(payment.paid_on ?? payment.created_on)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-amber-700">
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
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? "bg-slate-800 text-white"
          : "bg-white text-slate-600 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function Filter({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="space-y-1 text-xs font-semibold text-slate-500">
      <span>{label}</span>
      {children}
    </label>
  );
}
