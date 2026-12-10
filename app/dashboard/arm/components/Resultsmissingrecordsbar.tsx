// ─────────────────────────────────────────────────────────────────────────────
// ResultsMissingRecordsBar.tsx
//
// A full-width bar on the class arm's Results tab saying whether the student
// still has assessment scores to enter (see lib/Missingrecords.ts for what
// counts). It appears twice: below the summary card at the top of the
// student's results, and below the remark guide above the Teacher's Comment.
//
//   Missing   red: "3 subjects with missing records", then each subject with
//             its blank units: "Mathematics (CA2, EXAM) · Physics (EXAM)".
//   Complete  green: "All records entered".
//
// The parent passes null while the data needed to decide is still loading
// or failed to load; nothing is shown then, so the bar never claims
// "all entered" or "missing" on incomplete data.
// ─────────────────────────────────────────────────────────────────────────────

import { CircleAlert, CircleCheck } from "lucide-react";

import { describeMissingRecord, type MissingRecord } from "@/lib/Missingrecords";

export default function ResultsMissingRecordsBar({
  missing,
}: {
  missing: MissingRecord[] | null;
}) {
  if (missing === null) return null;

  if (missing.length === 0) {
    return (
      <div
        role="status"
        className="flex w-full items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-800"
      >
        <CircleCheck size={16} className="shrink-0" aria-hidden="true" />
        <p className="text-xs font-semibold">All records entered</p>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex w-full items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800"
    >
      <CircleAlert size={16} className="mt-px shrink-0" aria-hidden="true" />
      <div className="min-w-0 text-xs leading-relaxed">
        <p className="font-semibold">
          {missing.length} {missing.length === 1 ? "subject" : "subjects"} with
          missing records
        </p>
        <p className="text-rose-700">
          {missing.map(describeMissingRecord).join(" · ")}
        </p>
      </div>
    </div>
  );
}
