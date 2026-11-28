"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arms/components/Feesoverview.tsx
//
// The fees overview for a term (the current term unless another is picked):
// headline figures, takings, collections by method and by fee category, and
// one row per class leading to its fees page. A past term is read-only for
// charges (payments towards it can still be recorded).
// ─────────────────────────────────────────

import { useState } from "react";
import Link from "next/link";
import {
  Banknote,
  ChevronRight,
  Hourglass,
  Search,
  UserCheck,
  UserMinus,
  Wallet,
} from "lucide-react";
import EmptyState from "@/app/dashboard/components/Emptystate";
import FeesStat from "../../components/Feesstat";
import ProgressBar, { rateTone } from "../../components/Progressbar";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import TermPicker from "../../components/Termpicker";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import {
  CATEGORY_LABELS,
  formatMoney,
  formatMoneyCompact,
  PAYMENT_METHOD_LABELS,
  percent,
  toAmount,
} from "../../fees";
import { useFeesOverview } from "../../hooks/Usefees";

const SETUP_HREF = "/dashboard/configurations?tab=fees&view=term";

export default function FeesOverview() {
  const [termId, setTermId] = useState<string | undefined>();
  const [isCurrent, setIsCurrent] = useState(true);
  const [search, setSearch] = useState("");
  const overview = useFeesOverview(termId);

  const actions = (
    <>
      <FeesButton href="/dashboard/fees/counter" tone="primary">
        <Banknote size={14} /> Take a payment
      </FeesButton>
      <FeesButton href="/dashboard/fees/debtors">Debtors</FeesButton>
      <FeesButton href="/dashboard/fees/reports">Cash book</FeesButton>
      <FeesButton href={SETUP_HREF}>Set up fees</FeesButton>
    </>
  );

  return (
    <FeesLayout
      title="Fees"
      description="What each class was charged, what has come in and what is still owed."
      actions={actions}
    >
      <TermPicker
        onChange={(id, current) => {
          setTermId(id);
          setIsCurrent(current);
        }}
      />

      {!isCurrent && (
        <p className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          This term is closed: its charges can no longer change, but payments
          towards it can still be recorded.
        </p>
      )}

      {overview.isPending ? (
        <LoadingBlock />
      ) : overview.isError ? (
        overview.error.message.includes("no current term") ? (
          <div className="space-y-4 text-center">
            <EmptyState
              title="No current term"
              description="Set the school's current session and term to start working with fees."
            />
            <FeesButton href="/dashboard/configurations">
              Open Configurations
            </FeesButton>
          </div>
        ) : (
          <LoadError
            error={overview.error}
            onRetry={() => overview.refetch()}
          />
        )
      ) : (
        <OverviewBody
          data={overview.data.data}
          search={search}
          onSearch={setSearch}
        />
      )}
    </FeesLayout>
  );
}

function OverviewBody({
  data,
  search,
  onSearch,
}: {
  data: FeesOverview;
  search: string;
  onSearch: (value: string) => void;
}) {
  const { totals, currency } = data;
  const money = (value: Money) => formatMoney(value, currency);
  const compact = (value: Money) => formatMoneyCompact(value, currency);

  if (totals.students === 0) {
    return (
      <div className="space-y-4 text-center">
        <EmptyState
          title="No fees set up for this term"
          description="Create the term's fees, or copy last term's, and every student they apply to is billed straight away."
        />
        <FeesButton href={SETUP_HREF} tone="primary">
          Set up fees
        </FeesButton>
      </div>
    );
  }

  const query = search.trim().toLowerCase();
  const arms = data.arms.filter((row) => {
    if (!query) return true;
    const label =
      `${row.arm?.level ?? ""} ${row.arm?.name ?? ""}`.toLowerCase();
    return label.includes(query);
  });

  return (
    <div className="space-y-5">
      <section
        aria-label="Key figures"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <FeesStat
          label="Charged this term"
          value={compact(totals.charged)}
          valueTitle={money(totals.charged)}
          sub={`${money(totals.discounts)} in discounts`}
          icon={<Wallet size={16} />}
          tone="violet"
        />
        <FeesStat
          label="Collected"
          value={compact(totals.collected)}
          valueTitle={money(totals.collected)}
          sub={`${totals.collection_rate}% of what was charged`}
          icon={<UserCheck size={16} />}
          tone="emerald"
        />
        <FeesStat
          label="Still owed this term"
          value={compact(totals.outstanding)}
          valueTitle={money(totals.outstanding)}
          sub={`${totals.students_owing} of ${totals.students} students owe`}
          icon={<UserMinus size={16} />}
          tone="rose"
        />
        <FeesStat
          label="Arrears from earlier terms"
          value={compact(totals.arrears)}
          valueTitle={money(totals.arrears)}
          sub={`${totals.students_cleared} students fully cleared`}
          icon={<Hourglass size={16} />}
          tone="amber"
        />
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
          <h2 className="text-xs font-semibold text-slate-500">Takings</h2>
          <p className="mt-2 text-lg font-bold text-slate-800">
            {money(data.takings.today)}
          </p>
          <p className="text-xs text-slate-400">today</p>
          <p className="mt-2 text-sm font-semibold text-slate-700">
            {money(data.takings.this_week)}
          </p>
          <p className="text-xs text-slate-400">this week</p>
          <Link
            href="/dashboard/fees/reports"
            className="mt-3 inline-block text-xs font-semibold text-violet-600 hover:text-violet-700"
          >
            Open the cash book
          </Link>
        </div>
        <BreakdownCard
          title="Collected by method"
          lines={data.by_method.map((line) => ({
            label: PAYMENT_METHOD_LABELS[line.method],
            value: money(line.amount),
            share: percent(line.amount, totals.collected),
          }))}
        />
        <BreakdownCard
          title="By fee category"
          lines={data.by_category.map((line) => ({
            label: CATEGORY_LABELS[line.category],
            value: `${money(line.paid)} of ${money(line.charged)}`,
            share: percent(line.paid, line.charged),
          }))}
        />
      </section>

      <section aria-label="Classes" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-700">Classes</h2>
          <label className="relative w-full max-w-xs">
            <span className="sr-only">Search classes</span>
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Search classes"
              className="w-full rounded-full border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs focus:border-violet-400 focus:outline-none"
            />
          </label>
        </div>

        {arms.length === 0 ? (
          <EmptyState variant="search" title="No class matches" />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {arms.map((row) => {
              const rate = percent(row.collected, row.expected);
              const label = row.arm
                ? `${row.arm.level} ${row.arm.name}`
                : "No class";
              const content = (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {label}
                      </p>
                      <p className="text-xs text-slate-400">
                        {row.students} students · {row.indebted} owing
                      </p>
                    </div>
                    {row.arm && (
                      <ChevronRight size={16} className="mt-1 text-slate-300" />
                    )}
                  </div>
                  <ProgressBar
                    value={rate}
                    label={`${label}: ${rate}% collected`}
                    tone={rateTone(rate)}
                    className="mt-3"
                  />
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-400">Expected</dt>
                      <dd className="font-semibold text-slate-700">
                        {compact(row.expected)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Collected</dt>
                      <dd className="font-semibold text-emerald-700">
                        {compact(row.collected)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Owed</dt>
                      <dd className="font-semibold text-rose-700">
                        {compact(row.outstanding)}
                      </dd>
                    </div>
                  </dl>
                  {toAmount(row.arrears) > 0 && (
                    <p className="mt-2 text-xs text-amber-700">
                      Plus {money(row.arrears)} arrears from earlier terms
                    </p>
                  )}
                </>
              );
              return (
                <li key={row.arm?.id ?? "none"}>
                  {row.arm ? (
                    <Link
                      href={`/dashboard/fees/arm?id=${row.arm.id}`}
                      className="block rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                      {content}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function BreakdownCard({
  title,
  lines,
}: {
  title: string;
  lines: { label: string; value: string; share: number }[];
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <h2 className="text-xs font-semibold text-slate-500">{title}</h2>
      {lines.length === 0 ? (
        <p className="mt-3 text-xs text-slate-400">Nothing collected yet.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {lines.map((line) => (
            <li key={line.label}>
              <div className="flex justify-between gap-2 text-xs">
                <span className="truncate text-slate-600">{line.label}</span>
                <span className="shrink-0 font-semibold text-slate-700">
                  {line.value}
                </span>
              </div>
              <ProgressBar
                value={line.share}
                label={`${line.label}: ${line.share}%`}
                className="mt-1"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
