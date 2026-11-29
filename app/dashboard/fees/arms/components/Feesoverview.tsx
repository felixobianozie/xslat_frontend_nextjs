"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arms/components/Feesoverview.tsx
//
// The fees overview for a term (the current term unless another is picked
// below the banner). The banner carries the page heading, the term shown and
// the collection rate. Below it: headline figures (exact amounts), collections by method and by fee
// category, and the classes. Classes are named as on the arms list (code and
// section) and shown as a table on large screens and as cards below that;
// each has an action menu (View fees). A past term is read-only for charges
// (payments towards it can still be recorded).
// ─────────────────────────────────────────

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  Hourglass,
  Search,
  UserCheck,
  UserMinus,
  Users,
  Wallet,
} from "lucide-react";
import EmptyState from "@/app/dashboard/components/Emptystate";
import RowActionMenu from "@/app/dashboard/components/Rowactionmenu";
import FeesStat from "../../components/Feesstat";
import ProgressRing from "../../components/Progressring";
import ProgressBar, { rateTone } from "../../components/Progressbar";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import TermPicker from "../../components/Termpicker";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import {
  armCode,
  CATEGORY_LABELS,
  formatMoney,
  isPositive,
  PAYMENT_METHOD_LABELS,
  percent,
} from "../../fees";
import { useFeesOverview } from "../../hooks/Usefees";
import { termDisplayName } from "@/lib/Termname";

const SETUP_HREF = "/dashboard/configurations?tab=fees&view=term";

export default function FeesOverview() {
  const [termId, setTermId] = useState<string | undefined>();
  const [isCurrent, setIsCurrent] = useState(true);
  const [search, setSearch] = useState("");
  const overview = useFeesOverview(termId);

  return (
    <FeesLayout title="Fees" banner={<FeesBanner data={overview.data?.data} />}>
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

/** The overview's heading banner: the heading, the term shown, and the
 * collection rate. The ring stays beside the text, smaller on phones. */
function FeesBanner({ data }: { data?: FeesOverview }) {
  const rate = data?.totals.collection_rate;
  return (
    <header className="relative overflow-hidden rounded-3xl bg-linear-to-br from-indigo-950 via-indigo-900 to-violet-800 p-5 text-white shadow-lg sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/5" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-amber-400/10" />

      <div className="relative flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight sm:text-3xl">Fees</h1>
          <p className="mt-1 max-w-md text-xs text-indigo-200 sm:text-sm">
            What each class was charged, what has come in and what is still
            owed.
          </p>
          {data && (
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-widest text-indigo-200">
              {termDisplayName(data.term.name)} · {data.term.session}
            </p>
          )}
        </div>

        {rate !== undefined && (
          <>
            <div className="sm:hidden">
              <ProgressRing
                value={rate}
                label={`${rate}% collected`}
                size={76}
                strokeWidth={8}
              >
                <span className="text-base font-bold leading-none">
                  {rate}%
                </span>
                <span className="mt-0.5 text-[8px] uppercase tracking-wide text-indigo-200">
                  collected
                </span>
              </ProgressRing>
            </div>
            <div className="hidden sm:block">
              <ProgressRing value={rate} label={`${rate}% collected`}>
                <span className="text-2xl font-bold leading-none">{rate}%</span>
                <span className="mt-1 text-[10px] uppercase tracking-wide text-indigo-200">
                  collected
                </span>
              </ProgressRing>
            </div>
          </>
        )}
      </div>
    </header>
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
  const rows = data.arms.filter((row) => {
    if (!query) return true;
    if (!row.arm) return false;
    const label = `${armCode(row.arm)} ${row.arm.name} ${row.arm.level} ${row.arm.section}`;
    return label.toLowerCase().includes(query);
  });

  return (
    <div className="space-y-5">
      <section
        aria-label="Key figures"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <FeesStat
          label="Charged this term"
          value={money(totals.charged)}
          sub={`${money(totals.discounts)} in discounts`}
          icon={<Wallet size={16} />}
          tone="violet"
        />
        <FeesStat
          label="Collected"
          value={money(totals.collected)}
          sub={`${totals.collection_rate}% of what was charged`}
          icon={<UserCheck size={16} />}
          tone="emerald"
        />
        <FeesStat
          label="Still owed this term"
          value={money(totals.outstanding)}
          sub={`${totals.students_owing} of ${totals.students} students owe`}
          icon={<UserMinus size={16} />}
          tone="rose"
        />
        <FeesStat
          label="Arrears from earlier terms"
          value={money(totals.arrears)}
          sub={`${totals.students_cleared} students fully cleared`}
          icon={<Hourglass size={16} />}
          tone="amber"
        />
      </section>

      <section className="grid gap-3 md:grid-cols-2">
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
              className="w-full rounded-full border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-black placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
            />
          </label>
        </div>

        {rows.length === 0 ? (
          <EmptyState variant="search" title="No class matches" />
        ) : (
          <ClassList rows={rows} currency={currency} termId={data.term.id} />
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

// ── Classes ─────────────────────────────────────────────────────────────────

// Every standing, so the "No class" list shows all its students, as the card
// counts them, not only those who owe.
const ALL_STANDINGS = "unpaid,partial,paid,credit";

function ClassList({
  rows,
  currency,
  termId,
}: {
  rows: FeesOverviewArmRow[];
  currency: FeesCurrency;
  termId: string;
}) {
  const router = useRouter();
  const money = (value: Money) => formatMoney(value, currency);

  // A class opens its fees page. "No class" (bills of students not in any
  // class this term) opens Debtors filtered to those students for the term.
  function openRow(row: FeesOverviewArmRow) {
    router.push(
      row.arm
        ? `/dashboard/fees/arm?id=${row.arm.id}`
        : `/dashboard/fees/debtors?arm=none&term=${termId}&standing=${ALL_STANDINGS}`,
    );
  }

  function menu(row: FeesOverviewArmRow) {
    return (
      <RowActionMenu
        id={row.arm?.id ?? "no-class"}
        label={`Actions for ${row.arm ? armCode(row.arm) : "No class"}`}
        items={[
          row.arm
            ? {
                label: "View fees",
                icon: <Eye size={13} />,
                onClick: () => openRow(row),
              }
            : {
                label: "View students",
                icon: <Users size={13} />,
                onClick: () => openRow(row),
              },
        ]}
      />
    );
  }

  return (
    <>
      {/* Large screens: one table row per class */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                S/N
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Class
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Students
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Cleared
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Owing
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Expected
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Collected
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Outstanding
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Arrears
              </th>
              <th scope="col" className="w-40 px-4 py-3 font-semibold">
                Progress
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const rate = percent(row.collected, row.expected);
              const code = row.arm ? armCode(row.arm) : "No class";
              return (
                <tr
                  key={row.arm?.id ?? "none"}
                  className="border-t border-slate-100 transition-colors hover:bg-violet-50/40"
                >
                  <td className="px-4 py-3.5 text-slate-500">{index + 1}</td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => openRow(row)}
                      className="cursor-pointer text-left font-semibold text-slate-800 hover:text-violet-700"
                    >
                      {code}
                    </button>
                    {row.arm && (
                      <p className="text-xs text-slate-400">
                        {row.arm.section}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-600">
                    {row.students}
                  </td>
                  <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-emerald-600">
                    {row.cleared}
                  </td>
                  <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-rose-600">
                    {row.indebted}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-500">
                    {money(row.expected)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">
                    {money(row.collected)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-rose-700">
                    {money(row.outstanding)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-amber-700">
                    {money(row.arrears)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <ProgressBar
                        value={rate}
                        tone={rateTone(rate)}
                        label={`${code} collection`}
                      />
                      <span className="w-10 text-right text-xs font-semibold tabular-nums text-slate-600">
                        {rate}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">{menu(row)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Phones and tablets: one card per class */}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
        {rows.map((row) => {
          const rate = percent(row.collected, row.expected);
          const code = row.arm ? armCode(row.arm) : "No class";
          return (
            <li
              key={row.arm?.id ?? "none"}
              className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openRow(row)}
                    className="block max-w-full cursor-pointer truncate text-left text-sm font-bold text-slate-800 hover:text-violet-700"
                  >
                    {code}
                  </button>
                  <p className="truncate text-xs text-slate-400">
                    {row.arm ? `${row.arm.section} · ` : ""}
                    {row.students} students · {row.indebted} owing
                  </p>
                </div>
                {menu(row)}
              </div>
              <ProgressBar
                value={rate}
                label={`${code}: ${rate}% collected`}
                tone={rateTone(rate)}
                className="mt-3"
              />
              <dl className="mt-3 grid grid-cols-3 gap-2 text-[11px] sm:text-xs">
                <div>
                  <dt className="text-slate-400">Expected</dt>
                  <dd className="wrap-break-word font-semibold tabular-nums text-slate-700">
                    {money(row.expected)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Collected</dt>
                  <dd className="wrap-break-word font-semibold tabular-nums text-emerald-700">
                    {money(row.collected)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Outstanding</dt>
                  <dd className="wrap-break-word font-semibold tabular-nums text-rose-700">
                    {money(row.outstanding)}
                  </dd>
                </div>
              </dl>
              {isPositive(row.arrears) && (
                <p className="mt-2 text-xs text-amber-700">
                  Plus {money(row.arrears)} arrears from earlier terms
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
