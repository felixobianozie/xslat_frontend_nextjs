// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Armsummary.tsx
//
// The top of a class's fees page: how many students are cleared, part-paid
// and owing, and the fees charged in the class this term.
// ─────────────────────────────────────────

import { Lock } from "lucide-react";
import { termDisplayName } from "@/lib/Termname";
import {
  BOARDING_SCOPE_LABELS,
  CATEGORY_LABELS,
  formatMoney,
} from "../../fees";

export default function ArmSummary({ data }: { data: ClassFeesResponse }) {
  const count = (status: FeeStanding) =>
    data.students.filter((student) => student.status === status).length;

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <section
        aria-label="Standing"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm lg:col-span-1"
      >
        <Count
          label="Cleared"
          value={count("cleared")}
          tone="text-emerald-700"
        />
        <Count
          label="Part-paid"
          value={count("partial")}
          tone="text-amber-700"
        />
        <Count label="Owing" value={count("owing")} tone="text-rose-700" />
      </section>

      <section
        aria-label="Fee schedule"
        className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm lg:col-span-2"
      >
        <h2 className="text-xs font-semibold text-slate-500">
          Fees this term ({termDisplayName(data.term.name)} ·{" "}
          {data.term.session})
        </h2>
        {data.schedule.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            No fees are charged in this class.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-50 text-xs">
            {data.schedule.map((fee) => (
              <li
                key={fee.id}
                className="flex items-center justify-between gap-3 py-1.5"
              >
                <span className="min-w-0 text-slate-600">
                  <span className="font-semibold text-slate-700">
                    {fee.name}
                  </span>{" "}
                  · {CATEGORY_LABELS[fee.category]}
                  {fee.boarding_scope !== "all" &&
                    ` · ${BOARDING_SCOPE_LABELS[fee.boarding_scope]}`}
                  {fee.restrictions.includes("view_results") && (
                    <Lock
                      size={11}
                      className="ml-1 inline text-amber-700"
                      aria-label="Withholds results until paid"
                    />
                  )}
                </span>
                <span className="shrink-0 font-semibold text-slate-700">
                  {formatMoney(fee.amount, data.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Count({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="text-center">
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}
