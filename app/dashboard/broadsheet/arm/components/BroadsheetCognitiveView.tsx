"use client";

// ─────────────────────────────────────────────────────────────────────────────
// BroadsheetCognitiveView.tsx
//
// Wide academics table. Every column belongs to a (subject, unit) pair from
// the cognitive assessment format, plus a per-subject TOTAL and GRADE, plus
// the class-wide summary columns (Subjects Taken, Missing Records, Overall Total, Total
// Obtainable, Average, Position, Grades Summary, Decision).
//
// Rendering choices:
//   - The header is two-row: top row holds the subject name spanning all of
//     its unit columns, the second row holds the unit abbreviations.
//   - Header labels render horizontally (left-to-right). Earlier versions
//     rotated them vertically to conserve column width, but readability
//     won out over compactness — the outer wrapper scrolls horizontally
//     when the resulting table gets wider than the viewport.
//   - The outer wrapper scrolls in both axes inside a capped max-height, and
//     carries a small bottom-spacer div so the horizontal scrollbar doesn't
//     obscure the last data row.
//
// Exempted subjects and missing records (lib/Missingrecords.ts):
//   - Every cell of a subject the student is exempted from shows "N/A" in
//     blue (ExemptCell), so it is never mistaken for a blank score ("—").
//   - Missing Records, after Subjects Taken, counts the subjects with at
//     least one blank unit; exempted subjects are never counted. A count
//     above zero is a button that opens MissingRecordsModal with the
//     subjects and their blank units.
//
// Loading gate:
//   isPending (top-level, arm-fetch) is handled by the parent — this file
//   is only mounted once the arm has loaded. But secondary queries
//   (subjects, students, classResult) may still be in flight when we mount,
//   and rendering an empty state during that window would flash "No
//   subjects set up" for a fraction of a second. We show a `TableLoader`
//   instead while any of those three queries is still pending.
// ─────────────────────────────────────────────────────────────────────────────

import { Fragment, useMemo, useState } from "react";
import { SquareArrowOutUpRight } from "lucide-react";

import EmptyState from "../../../components/Emptystate";
import TableLoader from "../../../components/Tableloader";
import { useBroadsheetDetails } from "../context/BroadsheetDetailsProvider";
import { sortStudents, type BroadsheetSort } from "../broadsheetsort";
import BroadsheetRowActionMenu from "./BroadsheetRowActionMenu";
import StudentInfoModal, { StudentInfoVariant } from "./StudentInfoModal";
import MissingRecordsModal from "./MissingRecordsModal";
import ExemptCell from "./ExemptCell";
import { matchesPersonSearch, personName } from "@/lib/Personname";
import {
  findMissingRecords,
  isExempted,
  type MissingRecord,
} from "@/lib/Missingrecords";

// Tracks which row's modal is open. Stored at this level (rather than in
// each row) so only one modal is ever mounted at a time.
// Decision is the last column, so on a desktop the vertical scroll bar of the
// table sits over its right edge. The extra right padding widens the column a
// little, so its text stays clear of the bar.
const DECISION_COLUMN_CLASSES = "lg:pr-6";

interface ActiveModalState {
  variant: StudentInfoVariant;
  student: ArmStudent;
}

interface BroadsheetCognitiveViewProps {
  searchQuery: string;
  // The order chosen with the Sort button.
  sort: BroadsheetSort;
}

export default function BroadsheetCognitiveView({
  searchQuery,
  sort,
}: BroadsheetCognitiveViewProps) {
  const {
    arm,
    students,
    subjects,
    classResult,
    subjectsPending,
    studentsPending,
    classResultPending,
  } = useBroadsheetDetails();

  const [activeModal, setActiveModal] = useState<ActiveModalState | null>(null);
  // The student whose missing records are listed in MissingRecordsModal.
  const [missingFor, setMissingFor] = useState<{
    student: ArmStudent;
    missing: MissingRecord[];
  } | null>(null);

  // Sort assessment-format units by display_order so the column order is
  // stable across renders and matches the score-entry UI.
  const units = useMemo(() => {
    const list = arm?.cognitive_assessment_format?.units ?? [];
    return [...list].sort((a, b) => a.display_order - b.display_order);
  }, [arm?.cognitive_assessment_format]);

  // Sort subjects alphabetically by name so the header row is predictable.
  const orderedSubjects = useMemo(() => {
    return [...subjects].sort((a, b) =>
      a.definition.name.localeCompare(b.definition.name),
    );
  }, [subjects]);

  // Filter students by the parent's search box. We match on name and the
  // public_id so admins can look up either way.
  const visibleStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    return students.filter((s) => matchesPersonSearch(s, searchQuery));
  }, [students, searchQuery]);

  // Each student's academic total and class position, for sorting.
  const { totals, positions } = useMemo(() => {
    const totalsById: Record<string, number> = {};
    const positionsById: Record<string, number> = {};
    for (const [studentId, result] of Object.entries(classResult.students)) {
      totalsById[studentId] = result.total_score;
      positionsById[studentId] = result.position;
    }
    return { totals: totalsById, positions: positionsById };
  }, [classResult]);

  // The students in the order chosen with the Sort button.
  const sortedStudents = useMemo(
    () => sortStudents(visibleStudents, sort, totals, positions),
    [visibleStudents, sort, totals, positions],
  );

  if (!arm) return null;

  // Wait for every query this view depends on before deciding between the
  // table and an empty state. This eliminates the flash where `subjects`
  // is briefly `[]` (the provider's default) before the real fetch lands.
  if (subjectsPending || studentsPending || classResultPending) {
    return <TableLoader rows={8} className="my-4" />;
  }

  // ── Empty states (config or roster missing) ─────────────────────────────

  if (units.length === 0) {
    return (
      <EmptyState
        variant="generic"
        title="Cognitive format not configured"
        description="Set up the cognitive assessment format for this arm before viewing the broadsheet."
      />
    );
  }

  if (orderedSubjects.length === 0) {
    return (
      <EmptyState
        variant="generic"
        title="No subjects set up"
        description="Add subjects to this arm before viewing the cognitive broadsheet."
      />
    );
  }

  if (visibleStudents.length === 0) {
    return (
      <EmptyState
        variant={searchQuery ? "search" : "generic"}
        title={searchQuery ? "No matching students" : "No students in this arm"}
        description={
          searchQuery
            ? `No students match "${searchQuery}".`
            : "Add students to this arm to populate the broadsheet."
        }
      />
    );
  }

  return (
    <>
      {/* Wrapper handles BOTH axes of scroll. A capped max-height keeps the
          table from running off the page on long rosters; sticky thead
          pins the column headers during vertical scroll, and the SN/Action
          cells pin during horizontal scroll. */}
      <div className="overflow-auto max-h-[80vh] border border-indigo-100 rounded-2xl">
        <table className="table-auto bg-white text-[11px] w-full">
          <thead className="sticky top-0 z-30">
            {/* Top header row — bio + subject names + summary columns. */}
            <tr className="h-10 text-white bg-indigo-900">
              <th
                className="px-2 py-2 text-center sticky left-0 z-20 bg-indigo-900 w-10"
                rowSpan={2}
              >
                <span className="sr-only">Action</span>
              </th>
              <th
                className="px-2 py-2 text-center sticky left-10 z-20 bg-indigo-900 w-12 border-r border-r-indigo-300"
                rowSpan={2}
              >
                SN
              </th>
              <th
                className="px-3 py-2 text-left whitespace-nowrap border-r border-r-indigo-300"
                rowSpan={2}
              >
                Full Name
              </th>
              <th
                className="px-2 py-2 text-center whitespace-nowrap"
                rowSpan={2}
              >
                ID
              </th>
              <ColumnHeader
                extraClassName="border-l border-l-indigo-300"
                rowSpan={2}
              >
                SEX
              </ColumnHeader>

              {/* Subject group headers — span all of the subject's units +
                  TOTAL + GRADE. */}
              {orderedSubjects.map((subject) => (
                <ColumnHeader
                  key={subject.id}
                  colSpan={units.length + 2}
                  extraClassName="border-l border-l-indigo-300 shadow-[inset_0_-1px_0_0_#a5b4fc]"
                >
                  {subject.definition.name}
                </ColumnHeader>
              ))}

              {/* Summary columns — rotated on md-, horizontal on lg+. */}
              <SummaryHeader>Subjects Taken</SummaryHeader>
              <SummaryHeader>Missing Records</SummaryHeader>
              <SummaryHeader>Overall Total</SummaryHeader>
              <SummaryHeader>Total Obtainable</SummaryHeader>
              <SummaryHeader>Average</SummaryHeader>
              <SummaryHeader>Position</SummaryHeader>
              <SummaryHeader>Grades Summary</SummaryHeader>
              <SummaryHeader extraClassName={DECISION_COLUMN_CLASSES}>
                Decision
              </SummaryHeader>
            </tr>

            {/* Second header row — unit labels under each subject. */}
            <tr className="h-10 text-white bg-indigo-900">
              {orderedSubjects.map((subject) => (
                <Fragment key={`hdr2-${subject.id}`}>
                  {units.map((unit, idx) => (
                    <ColumnHeader
                      key={`${subject.id}-${unit.id}`}
                      extraClassName={
                        idx === 0 ? "border-l border-l-indigo-300" : ""
                      }
                    >
                      {unit.abbr}
                    </ColumnHeader>
                  ))}
                  <ColumnHeader key={`${subject.id}-total`}>TOTAL</ColumnHeader>
                  <ColumnHeader key={`${subject.id}-grade`}>GRADE</ColumnHeader>
                </Fragment>
              ))}
            </tr>
          </thead>

          <tbody>
            {sortedStudents.map((student, rowIndex) => {
              const studentResult = classResult.students[student.id];

              const gradeTally = (() => {
                const tally: Record<string, number> = {};
                if (!studentResult) return tally;
                for (const subjectResult of Object.values(
                  studentResult.subjects,
                )) {
                  const sym = subjectResult.grade_symbol ?? "—";
                  tally[sym] = (tally[sym] ?? 0) + 1;
                }
                return tally;
              })();

              return (
                <tr
                  key={student.id}
                  className={`h-10 text-center ${
                    rowIndex % 2 === 0 ? "bg-white" : "bg-indigo-50/40"
                  }`}
                >
                  <td
                    className={`px-2 py-1 sticky left-0 z-10 w-10 ${
                      rowIndex % 2 === 0 ? "bg-white" : "bg-indigo-50"
                    }`}
                  >
                    <BroadsheetRowActionMenu
                      studentId={student.id}
                      onPerformanceInfo={() =>
                        setActiveModal({ variant: "performance", student })
                      }
                      onResultAccessInfo={() =>
                        setActiveModal({ variant: "access", student })
                      }
                      onPrintResult={() => {
                        /* Placeholder — per-student print is not wired yet. */
                      }}
                    />
                  </td>

                  <td
                    className={`px-2 py-2 text-slate-500 sticky left-10 z-10 w-12 border-r border-r-indigo-100 ${
                      rowIndex % 2 === 0 ? "bg-white" : "bg-indigo-50"
                    }`}
                  >
                    {rowIndex + 1}
                  </td>
                  <td className="px-3 py-2 text-left whitespace-nowrap text-slate-800 min-w-44 border-r border-r-indigo-100">
                    {personName(student)}
                  </td>
                  <td className="px-2 py-2 text-slate-500 whitespace-nowrap">
                    {student.public_id ?? "—"}
                  </td>
                  <td className="px-2 py-2 border-l border-l-indigo-100 text-slate-600">
                    {student.gender ?? "—"}
                  </td>

                  {/* Subject groups */}
                  {orderedSubjects.map((subject) => {
                    const subjectResult = studentResult?.subjects[subject.id];

                    // Exempted: "N/A" in every cell of the subject.
                    if (isExempted(subject, student.id)) {
                      return (
                        <Fragment key={`${student.id}-${subject.id}-group`}>
                          {[
                            ...units.map((unit) => unit.id),
                            "total",
                            "grade",
                          ].map((cellKey, idx) => (
                            <td
                              key={`${student.id}-${subject.id}-${cellKey}`}
                              className={`px-1 py-2 ${
                                idx === 0 ? "border-l border-l-indigo-100" : ""
                              }`}
                            >
                              <ExemptCell />
                            </td>
                          ))}
                        </Fragment>
                      );
                    }

                    return (
                      <Fragment key={`${student.id}-${subject.id}-group`}>
                        {units.map((unit, idx) => {
                          // Score index i in `scores` corresponds to
                          // `units[i]` (both sorted by display_order). Do
                          // NOT read by display_order value directly — it
                          // can be non-contiguous.
                          const rawScore = subjectResult?.scores[idx];
                          return (
                            <td
                              key={`${student.id}-${subject.id}-${unit.id}`}
                              className={`px-1 py-2 text-slate-700 ${
                                idx === 0 ? "border-l border-l-indigo-100" : ""
                              }`}
                            >
                              <ScoreCell score={rawScore} />
                            </td>
                          );
                        })}
                        <td
                          key={`${student.id}-${subject.id}-total`}
                          className="px-1 py-2 font-semibold text-slate-800"
                        >
                          {subjectResult?.total ?? "—"}
                        </td>
                        <td
                          key={`${student.id}-${subject.id}-grade`}
                          className="px-1 py-2 text-slate-700"
                        >
                          {subjectResult?.grade_symbol ?? "—"}
                        </td>
                      </Fragment>
                    );
                  })}

                  {/* Summary cells */}
                  {/* Subjects Taken reads the backend's per-student
                      `subject_count` (arm-offered subjects minus the
                      student's exclusions) */}
                  <SummaryCell>{studentResult?.subject_count ?? 0}</SummaryCell>
                  <SummaryCell>
                    <MissingRecordsCount
                      missing={findMissingRecords(
                        student.id,
                        orderedSubjects,
                        units,
                        studentResult,
                      )}
                      studentName={personName(student)}
                      onOpen={(missing) => setMissingFor({ student, missing })}
                    />
                  </SummaryCell>
                  {/* Overall Total and Total Obtainable both come straight
                      from the backend compute payload. */}
                  <SummaryCell>{studentResult?.total_score ?? 0}</SummaryCell>
                  <SummaryCell>
                    {studentResult?.total_score_obtainable ?? 0}
                  </SummaryCell>
                  <SummaryCell>
                    {studentResult?.average.toFixed(2) ?? "—"}
                  </SummaryCell>
                  <SummaryCell>{studentResult?.position ?? "—"}</SummaryCell>
                  <SummaryCell>
                    {Object.entries(gradeTally)
                      .map(([sym, n]) => `${sym}:${n}`)
                      .join(", ") || "—"}
                  </SummaryCell>
                  <SummaryCell extraClassName={DECISION_COLUMN_CLASSES}>
                    <span
                      className={
                        studentResult?.decision === "Pass"
                          ? "text-emerald-600 font-semibold"
                          : studentResult?.decision === "Fail"
                            ? "text-red-500 font-semibold"
                            : "text-slate-500"
                      }
                    >
                      {studentResult?.decision ?? "—"}
                    </span>
                  </SummaryCell>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Spacer below the table so the horizontal scrollbar doesn't
            obscure the last row's content. `pb-*` on the wrapper doesn't
            reliably reserve space inside overflow-auto across browsers,
            so we drop a real spacer element instead. */}
        <div aria-hidden className="h-4" />
      </div>

      {missingFor && (
        <MissingRecordsModal
          student={missingFor.student}
          missing={missingFor.missing}
          onClose={() => setMissingFor(null)}
        />
      )}

      {activeModal && (
        <StudentInfoModal
          variant={activeModal.variant}
          student={activeModal.student}
          studentResult={classResult.students[activeModal.student.id]}
          totalClassSubjects={orderedSubjects.length}
          classSize={students.length}
          onClose={() => setActiveModal(null)}
        />
      )}
    </>
  );
}

// ── Header / cell primitives ─────────────────────────────────────────────
// Header cells render horizontally now. These helpers keep the JSX above
// skim-readable and centralise padding / border defaults so any future
// styling tweak lands in one place per file.

// Column header — plain horizontal text. Used for the SEX corner cell and
// the subject / unit labels in both header rows.
function ColumnHeader({
  children,
  extraClassName = "",
  colSpan,
  rowSpan,
}: {
  children: React.ReactNode;
  extraClassName?: string;
  colSpan?: number;
  rowSpan?: number;
}) {
  return (
    <th
      colSpan={colSpan}
      rowSpan={rowSpan}
      className={`px-2 py-2 text-center whitespace-nowrap ${extraClassName}`}
    >
      {children}
    </th>
  );
}

// Summary column header — horizontal text with the same border treatment
// as the summary body cells beneath it.
function SummaryHeader({
  children,
  extraClassName = "",
}: {
  children: React.ReactNode;
  extraClassName?: string;
}) {
  return (
    <th
      className={`px-2 py-2 border-l border-l-indigo-300 whitespace-nowrap ${extraClassName}`}
      rowSpan={2}
    >
      {children}
    </th>
  );
}

function SummaryCell({
  children,
  extraClassName = "",
}: {
  children: React.ReactNode;
  extraClassName?: string;
}) {
  return (
    <td
      className={`px-2 py-2 border-l border-l-indigo-100 text-slate-700 ${extraClassName}`}
    >
      {children}
    </td>
  );
}

// ── ScoreCell ─────────────────────────────────────────────────────────────
// Presentation for a single cognitive-score cell. Renders the raw score
// when present, "—" when missing, and a smaller-weight amber "ABS" pill for
// the absent sentinel (-1). Extracted so all three tables can share the same
// rendering for the absent case.
function ScoreCell({ score }: { score: number | null | undefined }) {
  if (score === -1) {
    return <span className="text-[9px] font-semibold text-amber-700">ABS</span>;
  }
  if (score == null) return <>—</>;
  return <>{score}</>;
}

// ── MissingRecordsCount ───────────────────────────────────────────────────
// The Missing Records cell. Zero is plain text. Above zero it is a red count
// with an outward-link icon, as a button that opens the student's list.
function MissingRecordsCount({
  missing,
  studentName,
  onOpen,
}: {
  missing: MissingRecord[];
  studentName: string;
  onOpen: (missing: MissingRecord[]) => void;
}) {
  if (missing.length === 0) return <>0</>;
  return (
    <button
      type="button"
      onClick={() => onOpen(missing)}
      aria-label={`${missing.length} ${missing.length === 1 ? "subject" : "subjects"} with missing records for ${studentName}. Show them`}
      className="cursor-pointer inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-rose-700 underline-offset-2 hover:bg-rose-50 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-200"
    >
      {missing.length}
      <SquareArrowOutUpRight size={11} strokeWidth={2.25} aria-hidden="true" />
    </button>
  );
}
