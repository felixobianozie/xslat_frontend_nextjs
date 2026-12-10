/**
 * Which of a student's subjects still have assessment scores to enter, and
 * which subjects the student is exempted from. Shared by the class arm's
 * Results tab and the broadsheet, so both always agree.
 *
 *   Exempted         a subject the arm offers that the student is excluded
 *                    from (the subject's `excluded_students`). Never counted
 *                    as missing.
 *   Missing record   a subject the arm offers, the student is not exempted
 *                    from, with at least one assessment unit still blank.
 *                    A unit marked absent (-1) counts as recorded.
 *
 * The compute payload lists a subject under a student only once a record
 * exists for it, so a subject with no record at all has every unit blank.
 * The `scores` array of a subject lines up with the arm's assessment units
 * sorted by display_order (position i = the i-th unit in that order).
 */

// The parts of an assessment unit this needs.
interface AssessmentUnit {
  abbr: string;
  display_order: number;
}

export interface MissingRecord {
  subjectId: string;
  subjectName: string;
  // Abbreviations of the blank units, in display order ("CA2", "EXAM").
  // Empty when the arm has no assessment units configured.
  blankUnits: string[];
}

// Whether the student is exempted from (excluded from) the subject.
export function isExempted(subject: ArmSubject, studentId: string): boolean {
  return subject.excluded_students.some((student) => student.id === studentId);
}

// The subjects with missing records for one student, in the order of
// `subjects`. `studentResult` is undefined when the student has no computed
// result yet; then every subject they take is missing in full.
export function findMissingRecords(
  studentId: string,
  subjects: ArmSubject[],
  units: AssessmentUnit[],
  studentResult: StudentAssessmentResult | undefined,
): MissingRecord[] {
  const orderedUnits = [...units].sort(
    (a, b) => a.display_order - b.display_order,
  );
  const missing: MissingRecord[] = [];

  for (const subject of subjects) {
    if (isExempted(subject, studentId)) continue;

    const scores = studentResult?.subjects[subject.id]?.scores;
    const blankUnits = orderedUnits
      .filter((_, index) => scores?.[index] === null || scores?.[index] === undefined)
      .map((unit) => unit.abbr);

    // No units configured: missing only when the subject has no record.
    const hasNoRecord = scores === undefined;
    if (blankUnits.length > 0 || (orderedUnits.length === 0 && hasNoRecord)) {
      missing.push({
        subjectId: subject.id,
        subjectName: subject.definition.name,
        blankUnits,
      });
    }
  }
  return missing;
}

// "Mathematics (CA2, EXAM)", or just the name when no unit is listed.
export function describeMissingRecord(record: MissingRecord): string {
  return record.blankUnits.length > 0
    ? `${record.subjectName} (${record.blankUnits.join(", ")})`
    : record.subjectName;
}
