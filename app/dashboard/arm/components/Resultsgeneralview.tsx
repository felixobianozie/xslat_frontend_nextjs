"use client";

// ─────────────────────────────────────────────────────────────────────────────
// ResultsGeneralView.tsx
//
// "GENERAL" filter view — the home of the term-end remark writing flow.
//
// Layout:
//   1. Academic results (read-only) — full per-subject cognitive table so the
//      remark writer can see exactly how the student performed across every
//      subject (scores, total, grade, remark) before drafting comments.
//   2. Behaviours — full editable trait grid so the remark writer can review
//      each affective score, grade, and band remark and correct any wrong
//      value without leaving the General view.
//   3. Skills — same shape for psychomotor traits, also editable in place.
//   4. Remark guide (ResultsRemarkGuide) — the student's name, average,
//      position, decision, grade summary, and strongest / weakest subjects,
//      shown once, directly above the comments, so both can be written
//      without scrolling back to the figures — followed by the
//      missing-records bar (ResultsMissingRecordsBar).
//   5. Teacher's Comment editor.
//   6. Principal's Comment editor.
//
// The summary stats card at the top of the pane (in ResultsDetailPane) shows
// the same headline figures; the academics block here is the full breakdown.
//
// Sub-sections are rendered via the same dedicated view components used by the
// ACADEMICS / BEHAVIOURS / SKILLS filters so the visual shape and edit flow
// stay consistent — no duplicate display or edit logic to maintain.
// ─────────────────────────────────────────────────────────────────────────────

import { useArmDetails } from "../context/Armdetailsprovider";
import ResultsAcademicsView from "./Resultsacademicsview";
import ResultsRemarkGuide from "./Resultsremarkguide";
import ResultsMissingRecordsBar from "./Resultsmissingrecordsbar";
import type { MissingRecord } from "@/lib/Missingrecords";
import ResultsRemarks from "./Resultsremarks";
import ResultsTraitsGridView from "./Resultstraitsgridview";

interface ResultsGeneralViewProps {
  student: ArmStudent;
  studentResult: StudentAssessmentResult | undefined;
  // From the class compute payload, for the remark guide.
  classAverage: number;
  population: number;
  // The student's subjects with missing records; null while unknown.
  missingRecords: MissingRecord[] | null;
}

export default function ResultsGeneralView({
  student,
  studentResult,
  classAverage,
  population,
  missingRecords,
}: ResultsGeneralViewProps) {
  const { arm } = useArmDetails();

  return (
    <div className="flex flex-col gap-6">
      {/* ── Academic results (read-only) ─────────────────────────────── */}
      <ResultsAcademicsView
        student={student}
        studentResult={studentResult}
        units={arm?.cognitive_assessment_format?.units}
      />

      {/* ── Behaviours ───────────────────────────────────────────────── */}
      <ResultsTraitsGridView
        kind="affective"
        student={student}
        traits={arm?.affective_assessment_format?.behaviours ?? []}
        gradingFormat={arm?.aff_grading_format}
        existingResults={studentResult?.behaviours ?? {}}
      />

      {/* ── Skills ───────────────────────────────────────────────────── */}
      <ResultsTraitsGridView
        kind="psychomotor"
        student={student}
        traits={arm?.psychomotor_assessment_format?.activities ?? []}
        gradingFormat={arm?.psy_grading_format}
        existingResults={studentResult?.skills ?? {}}
      />

      {/* ── Remarks ──────────────────────────────────────────────────── */}
      {/* The guide sits close to the Teacher's Comment it introduces. */}
      <div className="flex flex-col gap-3">
        <ResultsRemarkGuide
          student={student}
          studentResult={studentResult}
          classAverage={classAverage}
          population={population}
        />
        <ResultsMissingRecordsBar missing={missingRecords} />
        <ResultsRemarks
          kind="teacher"
          student={student}
          existingRemark={studentResult?.teachers_remark ?? ""}
        />
      </div>
      <ResultsRemarks
        kind="supervisor"
        student={student}
        existingRemark={studentResult?.supervisors_remark ?? ""}
      />
    </div>
  );
}
