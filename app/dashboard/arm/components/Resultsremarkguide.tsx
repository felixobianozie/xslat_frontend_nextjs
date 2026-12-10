"use client";

// ─────────────────────────────────────────────────────────────────────────────
// ResultsRemarkGuide.tsx
//
// A compact summary of one student's results, shown once above the Teacher's
// Comment in the GENERAL view so the teacher and the principal can write
// their comments without scrolling back to the figures. It shows whether the
// comments are being viewed or edited.
//
//   Header   the student's name and ID, so it is always clear whose figures
//            these are.
//   Row      Average (with the gap to the class average), Position, Decision
//            (Pass / Fail, which also decides promotion at session rollover)
//            and the grade summary. Four cells on wider screens, 2 × 2 on
//            phones.
//   Line     the strongest and weakest subjects by total (see pickExtremes).
//
// Everything comes from the class compute payload the page has already
// loaded. Colour is kept to the Pass / Fail word.
// ─────────────────────────────────────────────────────────────────────────────

import { personName } from "@/lib/Personname";
import { ordinal } from "@/lib/Ordinal";

interface ResultsRemarkGuideProps {
  student: ArmStudent;
  // Undefined when the student is not in the compute payload yet.
  studentResult: StudentAssessmentResult | undefined;
  classAverage: number;
  population: number;
}

// The borders between the four cells: a 2 × 2 grid on phones, one row from
// `sm` up. Indexed by the cell's position.
const CELL_BORDERS = [
  "",
  "border-l border-slate-200",
  "border-t border-slate-200 sm:border-t-0 sm:border-l",
  "border-t border-l border-slate-200 sm:border-t-0",
];

// The strongest and weakest subjects, compared by total. Totals are
// comparable because every subject in an arm uses the arm's one cognitive
// assessment format, so they share the same maximum.
//   - Subjects with no score recorded yet are left out.
//   - Ties keep the subjects' display order.
//   - Up to two on each side, never the same subject on both: with fewer
//     than four scored subjects each side gets one; with fewer than two,
//     none.
//   - When every scored subject has the same total there is nothing to
//     contrast, so neither side is shown.
function pickExtremes(subjects: SubjectAssessmentResult[]): {
  strongest: SubjectAssessmentResult[];
  weakest: SubjectAssessmentResult[];
} {
  const scored = subjects
    .filter((subject) => subject.scores.some((score) => score !== null))
    .sort((a, b) => a.display_order - b.display_order);

  const perSide = Math.min(2, Math.floor(scored.length / 2));
  if (perSide === 0) return { strongest: [], weakest: [] };

  // Array.sort keeps equal totals in display order.
  const highestFirst = [...scored].sort((a, b) => b.total - a.total);
  const highest = highestFirst[0].total;
  const lowest = highestFirst[highestFirst.length - 1].total;
  if (highest === lowest) return { strongest: [], weakest: [] };

  const strongest = highestFirst.slice(0, perSide);
  const weakest = [...scored]
    .sort((a, b) => a.total - b.total)
    .filter((subject) => !strongest.includes(subject))
    .slice(0, perSide);
  return { strongest, weakest };
}

function subjectLabel(subject: SubjectAssessmentResult): string {
  return `${subject.subject_name ?? subject.subject_abbr ?? "Subject"} ${subject.total}`;
}

// "+7.20 vs class 61.20", "−3.10 vs class 61.20" or "Equal to class 61.20".
function comparedWithClass(average: number, classAverage: number): string {
  const gap = Number((average - classAverage).toFixed(2));
  const classText = `class ${classAverage.toFixed(2)}`;
  if (gap === 0) return `Equal to ${classText}`;
  const sign = gap > 0 ? "+" : "−";
  return `${sign}${Math.abs(gap).toFixed(2)} vs ${classText}`;
}

export default function ResultsRemarkGuide({
  student,
  studentResult,
  classAverage,
  population,
}: ResultsRemarkGuideProps) {
  const decision = studentResult?.decision ?? "—";
  const decisionColour =
    decision === "Pass"
      ? "text-emerald-700"
      : decision === "Fail"
        ? "text-rose-700"
        : "text-slate-800";

  // Only the grades the student earned, in alphabetical order, as in the
  // summary card at the top of the page.
  const grades = Object.entries(studentResult?.grading_summary ?? {})
    .filter(([, count]) => count > 0)
    .sort(([a], [b]) => a.localeCompare(b));

  const { strongest, weakest } = pickExtremes(
    Object.values(studentResult?.subjects ?? {}),
  );

  return (
    <section
      aria-label={`Results summary for ${personName(student)}`}
      className="rounded-xl border border-slate-200 bg-slate-50/60"
    >
      {/* Whose figures these are */}
      <div className="flex items-baseline gap-2 border-b border-slate-200 px-3 py-2 min-w-0">
        <span className="text-xs font-semibold text-slate-800 truncate">
          {personName(student)}
        </span>
        {student.public_id && (
          <span className="shrink-0 font-mono text-[10px] text-slate-400">
            {student.public_id}
          </span>
        )}
      </div>

      {/* The four key figures */}
      <dl className="grid grid-cols-2 sm:grid-cols-4">
        <GuideCell label="Average" className={CELL_BORDERS[0]}>
          {studentResult ? (
            <>
              <span>{studentResult.average.toFixed(2)}</span>
              <span className="block text-[10px] font-normal text-slate-500">
                {comparedWithClass(studentResult.average, classAverage)}
              </span>
            </>
          ) : (
            "—"
          )}
        </GuideCell>

        <GuideCell label="Position" className={CELL_BORDERS[1]}>
          {studentResult ? (
            <>
              {ordinal(studentResult.position)}{" "}
              <span className="text-xs font-normal text-slate-400">
                of {population}
              </span>
            </>
          ) : (
            "—"
          )}
        </GuideCell>

        <GuideCell label="Decision" className={CELL_BORDERS[2]}>
          <span className={decisionColour}>{decision}</span>
        </GuideCell>

        <GuideCell label="Grades" className={CELL_BORDERS[3]}>
          {grades.length > 0 ? (
            <span className="flex flex-wrap gap-x-2">
              {grades.map(([symbol, count]) => (
                <span
                  key={symbol}
                  className="inline-flex items-baseline gap-0.5"
                >
                  {symbol}
                  <span className="text-[10px] font-normal text-slate-400">
                    ×{count}
                  </span>
                </span>
              ))}
            </span>
          ) : (
            "—"
          )}
        </GuideCell>
      </dl>

      {/* Strongest and weakest subjects */}
      {strongest.length > 0 && (
        <div className="flex flex-col gap-x-4 gap-y-1 border-t border-slate-200 px-3 py-2 text-[11px] text-slate-600 sm:flex-row sm:flex-wrap">
          <span>
            <span className="text-slate-400">Strongest:</span>{" "}
            {strongest.map(subjectLabel).join(" · ")}
          </span>
          <span>
            <span className="text-slate-400">Weakest:</span>{" "}
            {weakest.map(subjectLabel).join(" · ")}
          </span>
        </div>
      )}
    </section>
  );
}

// One labelled figure in the guide's row.
function GuideCell({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 px-3 py-2 ${className}`}>
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="text-sm font-semibold leading-tight tabular-nums text-slate-800">
        {children}
      </dd>
    </div>
  );
}
