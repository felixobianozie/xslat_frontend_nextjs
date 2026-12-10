"use client";

// ─────────────────────────────────────────────────────────────────────────────
// ViewAssessmentPanel.tsx
//
// Read-only grid showing cognitive scores for every student in the arm who
// offers the selected subject. Each row = one student; columns = cognitive
// units (e.g. CA1, CA2, EXAM) + a TOTAL column.
//
// Layout notes:
//   - Mobile (< md): stacked card list. Each student sits in their own card
//     with a numbered avatar, name, running total, and a grid of read-only
//     score tiles — one per unit. Chosen to eliminate horizontal scrolling
//     on phones so a supervisor can eyeball scores without swiping sideways.
//   - md and up: table layout, one row per student. Rows alternate between
//     no shade and a light grey, with a thin line between them and a light
//     violet highlight under the mouse, so the eye can follow one student's
//     scores across the row. The panel has no background of its own and sits
//     on the dashboard's slate-50 page, so the alternate shade is slate-100.
//   Both layouts share the same lookup (`scoresByStudent`) and totals
//   calculation — only the presentation differs.
//
// Offering-students rule (from the backend):
//   A student in an arm offers a subject iff the subject is linked to the arm
//   (via SubjectArm — guaranteed because we got the subject from
//   subject/list/?arm=...) AND the student's id is NOT in
//   subject.excluded_students.
//
// Score lookup:
//   The subject's saved scores load from GET arm/subject-scores/ when the
//   panel opens (useArmSubjectScores): one row for each student who has a
//   record for the subject, with their score for each unit. A student with no
//   row = blank cell. -1 = absent (rendered as "Abs").
//
// Empty states:
//   - cognitive_assessment_format missing on the arm  → arm config incomplete
//   - no offering students                            → nothing to show
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useMemo } from "react";
import { ChevronLeft, Pencil } from "lucide-react";
import { toast } from "react-toastify";

import { useArmResultRoster } from "@/lib/Usearmresultroster";
import { useArmSubjectScores } from "@/lib/Usearmsubjectscores";
import { useArmDetails } from "../context/Armdetailsprovider";
import EmptyState from "../../components/Emptystate";
import { personName } from "@/lib/Personname";

// ── Constants ────────────────────────────────────────────────────────────────

// Human labels for the single-letter gender codes returned by the backend.
const GENDER_LABELS: Record<string, string> = {
  M: "Male",
  F: "Female",
  O: "Other",
};

interface ViewAssessmentPanelProps {
  show: boolean;
  subject: ArmSubject | null;
  onClose: () => void;
  onSwitchToRecord: () => void;
}

export default function ViewAssessmentPanel({
  show,
  subject,
  onClose,
  onSwitchToRecord,
}: ViewAssessmentPanelProps) {
  const { armId, arm } = useArmDetails();

  // ── Reference data: units (column definitions) ────────────────────────────
  // Sorted by display_order so columns appear left-to-right in the order the
  // teacher expects (CA1 → CA2 → EXAM).
  const units = useMemo(() => {
    const u = arm?.cognitive_assessment_format?.units ?? [];
    return [...u].sort((a, b) => a.display_order - b.display_order);
  }, [arm]);

  // Maximum total achievable across all units — used in the TOTAL column header.
  const maxTotal = useMemo(
    () => units.reduce((sum, u) => sum + u.max_score, 0),
    [units],
  );

  // ── Class roster ──────────────────────────────────────────────────────────
  // The result roster: names as the result sheet prints them (the values
  // captured at submission while the arm is pending or approved). It arrives
  // males first, then females, then by last name and first name.
  const {
    data: rosterData,
    isPending: rosterPending,
    isError: rosterIsError,
    error: rosterError,
  } = useArmResultRoster(armId, show);

  // ── Saved scores for this subject ─────────────────────────────────────────
  const {
    data: scoresData,
    isLoading: scoresLoading,
    isError: scoresIsError,
    error: scoresError,
  } = useArmSubjectScores(armId, subject?.id ?? "", show);

  useEffect(() => {
    if (scoresIsError && scoresError) {
      toast.error(
        scoresError instanceof Error
          ? scoresError.message
          : "Failed to load the saved scores.",
      );
    }
  }, [scoresIsError, scoresError]);

  useEffect(() => {
    if (rosterIsError && rosterError) {
      toast.error(
        rosterError instanceof Error
          ? rosterError.message
          : "Failed to load class roster.",
      );
    }
  }, [rosterIsError, rosterError]);

  // ── Build offering students + score lookup ────────────────────────────────
  // Step 1: filter roster down to students who offer this subject (NOT in
  // subject.excluded_students).
  // Step 2: build a studentId → cognitive_record map so each row can resolve
  // its scores in O(1) during render.
  const { offeringStudents, scoresByStudent } = useMemo(() => {
    const empty = {
      offeringStudents: [] as ArmStudent[],
      scoresByStudent: {} as Record<string, Record<string, number>>,
    };
    if (!subject) return empty;

    const excluded = new Set(subject.excluded_students.map((s) => s.id));
    const roster = rosterData?.data ?? [];
    const offering = roster.filter((s) => !excluded.has(s.id));

    // Build the unitId → score lookup per student from the subject's saved
    // scores. Students with no record for this subject stay absent from the
    // map and render blank cells.
    const scoresMap: Record<string, Record<string, number>> = {};
    for (const saved of scoresData?.data ?? []) {
      scoresMap[saved.student_id] = saved.scores;
    }

    return { offeringStudents: offering, scoresByStudent: scoresMap };
  }, [subject, rosterData, scoresData]);

  const armLabel = arm
    ? `${arm.level.section.abbr} ${arm.level.abbr} ${arm.abbr}`
    : "—";

  // Score-tile column count. Same logic as the record panel: 2 units get a
  // 2-column grid so tiles don't leave an odd empty slot; everything else
  // uses 3 columns and wraps.
  const mobileGridCols = units.length === 2 ? "grid-cols-2" : "grid-cols-3";

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      className={`transition-all duration-500 ease-in-out overflow-hidden ${
        show ? "w-full opacity-100" : "w-0 opacity-0 h-0"
      }`}
    >
      <div className="w-full">
        <button
          onClick={onClose}
          className="cursor-pointer flex items-center gap-1 text-xs text-red-600 hover:text-red-700 my-5 md:my-8 transition-all hover:scale-105 w-fit"
        >
          <ChevronLeft size={14} />
          <span>Back</span>
        </button>

        <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm mb-10">
          {/* Header */}
          <div className="bg-slate-100 border-b border-slate-200 px-4 md:px-5 py-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-800">
                {subject?.definition.name ?? "Assessment"} : {armLabel}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Read-only view of cognitive scores.
              </p>
            </div>
            <button
              onClick={onSwitchToRecord}
              className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 text-xs bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition-colors shadow-sm shadow-violet-200"
            >
              <Pencil size={12} />
              Switch to record mode
            </button>
          </div>

          {/* Body — empty states first, then the grid */}
          {!arm?.cognitive_assessment_format ? (
            <EmptyState
              variant="generic"
              title="Arm configuration incomplete"
              description="A cognitive assessment format hasn't been set up for this arm yet. Configure one before recording or viewing scores."
            />
          ) : rosterPending || scoresLoading ? (
            <div className="p-5">
              <p className="text-xs text-slate-400">Loading roster…</p>
            </div>
          ) : offeringStudents.length === 0 ? (
            <EmptyState
              variant="generic"
              title="No students offer this subject"
              description="Either no students are enrolled in this arm, or every enrolled student has been excluded from this subject."
            />
          ) : (
            <>
              {/* ── Mobile: stacked card list (visible below md) ─────────
                  Each student sits in a card with a numbered avatar,
                  identity block, running total, and a grid of read-only
                  score tiles. Uses the same scoresByStudent lookup and
                  total calculation as the desktop table below. */}
              <div className="md:hidden divide-y divide-slate-100">
                {offeringStudents.map((student, index) => {
                  const scoreByUnit = scoresByStudent[student.id] ?? {};
                  // Sum across the configured units only. Blank cells and -1
                  // (absent) both contribute 0 so partially-scored rows still
                  // show a meaningful total.
                  const total = units.reduce((sum, unit) => {
                    const v = scoreByUnit[unit.id];
                    if (v === undefined || v < 0) return sum;
                    return sum + v;
                  }, 0);
                  // A row is "scored" when at least one unit has a value in
                  // the lookup. Used to lift the visual weight of scored
                  // rows above blank ones.
                  const hasAnyScore = units.some(
                    (unit) => scoreByUnit[unit.id] !== undefined,
                  );

                  return (
                    <div key={student.id} className="p-4">
                      {/* Student header: numbered avatar + name/id + total */}
                      <div className="flex items-center gap-3 mb-4">
                        <div className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold bg-violet-50 text-violet-600">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {personName(student)}
                          </p>
                          {(student.public_id || student.gender) && (
                            <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5">
                              {student.public_id && (
                                <span className="font-mono truncate">
                                  {student.public_id}
                                </span>
                              )}
                              {student.public_id && student.gender && (
                                <span aria-hidden="true">·</span>
                              )}
                              {student.gender && (
                                <span>{GENDER_LABELS[student.gender]}</span>
                              )}
                            </p>
                          )}
                        </div>
                        {/* Running total pinned to the right — mirrors the
                            desktop TOTAL column. The /{maxTotal} suffix sits
                            with the "Total" label so the score itself gets
                            full visual weight. */}
                        <div className="shrink-0 text-right leading-tight">
                          <div className="text-[9px] uppercase tracking-wide text-slate-400">
                            Total{" "}
                            <span className="normal-case tracking-normal">
                              /{maxTotal}
                            </span>
                          </div>
                          <div
                            className={`text-xl font-bold mt-0.5 ${
                              hasAnyScore ? "text-violet-700" : "text-slate-300"
                            }`}
                          >
                            {total}
                          </div>
                        </div>
                      </div>

                      {/* Read-only score tiles — one per cognitive unit */}
                      <div className={`grid ${mobileGridCols} gap-2.5`}>
                        {units.map((unit) => {
                          const v = scoreByUnit[unit.id];
                          const isAbsent = v === -1;
                          const isBlank = v === undefined;
                          return (
                            <div
                              key={unit.id}
                              className={`relative rounded-xl border-2 bg-white px-2 py-3 text-center ${
                                isBlank
                                  ? "border-slate-200"
                                  : isAbsent
                                    ? "border-amber-200 bg-amber-50/40"
                                    : "border-violet-200 bg-violet-50/40"
                              }`}
                            >
                              {/* Floating pill label: unit abbr + max score.
                                  Matches the record panel's tile label so
                                  switching modes stays visually consistent. */}
                              <span
                                className={`absolute -top-2 left-2.5 px-1.5 text-[10px] font-medium bg-white rounded ${
                                  isBlank
                                    ? "text-slate-500"
                                    : isAbsent
                                      ? "text-amber-600"
                                      : "text-violet-600"
                                }`}
                              >
                                {unit.abbr}
                                <span className="text-slate-400 font-normal ml-0.5">
                                  /{unit.max_score}
                                </span>
                              </span>
                              <span
                                className={`block text-sm font-semibold ${
                                  isBlank
                                    ? "text-slate-300"
                                    : isAbsent
                                      ? "text-amber-600"
                                      : "text-slate-700"
                                }`}
                              >
                                {isBlank ? "—" : isAbsent ? "Abs" : v}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* ── Desktop / tablet: table ─────────────────────────────── */}
              <div className="hidden md:block overflow-x-auto p-5">
                <table className="w-full text-xs min-w-150">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200">
                      <th className="py-3 pr-4 font-semibold w-12">#</th>
                      <th className="py-3 pr-4 font-semibold">Student</th>
                      {units.map((unit) => (
                        <th
                          key={unit.id}
                          className="py-3 px-2 font-semibold text-center"
                        >
                          <div className="flex flex-col items-center">
                            <span>{unit.abbr}</span>
                            <span className="text-[9px] font-normal text-slate-400">
                              /{unit.max_score}
                            </span>
                          </div>
                        </th>
                      ))}
                      <th className="py-3 px-2 font-semibold text-center bg-violet-50 rounded-tr-lg">
                        <div className="flex flex-col items-center">
                          <span>TOTAL</span>
                          <span className="text-[9px] font-normal text-slate-400">
                            /{maxTotal}
                          </span>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {offeringStudents.map((student, index) => {
                      const scoreByUnit = scoresByStudent[student.id] ?? {};
                      // Sum across the configured units only. Blank cells and -1
                      // (absent) both contribute 0 so partially-scored rows still
                      // show a meaningful total.
                      const total = units.reduce((sum, unit) => {
                        const v = scoreByUnit[unit.id];
                        if (v === undefined || v < 0) return sum;
                        return sum + v;
                      }, 0);
                      return (
                        <tr
                          key={student.id}
                          className="transition-colors even:bg-slate-100/70 hover:bg-violet-50"
                        >
                          <td className="py-3 pr-4 text-slate-500">
                            {index + 1}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex flex-col">
                              <span className="text-slate-800">
                                {personName(student)}
                              </span>
                              {(student.public_id || student.gender) && (
                                <span className="text-[10px] text-slate-400 flex items-center gap-1.5">
                                  {student.public_id && (
                                    <span className="font-mono">
                                      {student.public_id}
                                    </span>
                                  )}
                                  {student.public_id && student.gender && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  {student.gender && (
                                    <span>{GENDER_LABELS[student.gender]}</span>
                                  )}
                                </span>
                              )}
                            </div>
                          </td>
                          {units.map((unit) => {
                            const v = scoreByUnit[unit.id];
                            return (
                              <td
                                key={unit.id}
                                className="py-3 px-2 text-center text-slate-700"
                              >
                                {v === undefined ? "—" : v === -1 ? "Abs" : v}
                              </td>
                            );
                          })}
                          <td className="py-3 px-2 text-center font-semibold text-violet-700 bg-violet-50/40">
                            {total}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
