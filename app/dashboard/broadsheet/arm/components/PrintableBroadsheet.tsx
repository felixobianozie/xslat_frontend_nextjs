"use client";

// ─────────────────────────────────────────────────────────────────────────────
// PrintableBroadsheet.tsx
//
// Print-only version of the cognitive broadsheet, laid out for the paper
// chosen from the Print menu (A4 or A3, landscape) at the density chosen in
// the Print settings ("subjects per page"; see resolvePrintDensity).
// All sizes come from ../printlayout.ts; this file only draws what that plan
// describes.
//
// Pages and sheets:
//   - Subjects fill each score page to capacity in order (planPages). Every
//     page carries SN, FULL NAME, ID and SEX; the last score page carries the
//     summary columns,
//     or, when they are too wide to share a page, they follow on pages of
//     their own.
//   - Each score page's students are split into sheets of rowsPerSheet rows.
//     Every sheet starts with its title, e.g. "JSS 1 A: First Term ·
//     2026/2027 Broadsheet (Page 1 of 4)", and a sheet that continues a page adds
//     ", continued". The numbering counts the score pages and the reference
//     page, so the set reads as one document.
//   - The final page is the reference page, kept compact so it usually fits
//     one sheet: the academic grading system (grade letters, then each band's
//     range and remark), a details table with one full-width row each for the
//     pass rule, the class teachers and the key to abbreviations (N/A, ABS),
//     then the subject teachers (with public IDs) in side-by-side tables (two
//     on A4, three on A3). Each subject-teacher row is as tall as its text
//     (up to four lines); each sheet's subjects are shared evenly between
//     its tables, in order, and continue onto further sheets, titled the same
//     way, only when they cannot fit.
//
// Borders:
//   Every header cell has a visible light border on the dark header. Each
//   subject group (its units, T and G) has a thicker border on both sides,
//   in the same colour as the borders around it (light indigo in the header,
//   light grey in the body), running the full height of the table; the
//   summary columns start with the same thicker border. The same on every
//   paper layout.
//
// Fitting the page:
//   The table uses fixed column widths (column units × the layout's unit
//   width; every column inside a subject wide enough for "ABS", "N/A" and
//   "100", unit columns also for their labels), spans the full usable width
//   (the spare width goes to FULL NAME, so margins are even on every page),
//   and has fixed row heights, and body rows stay on one line (a long name
//   ends in "…"), so nothing can push the table past the page. Widths and
//   heights come from the configuration at runtime, so they are set with
//   inline styles: Tailwind classes cannot be generated from runtime values.
//
// Cells: exempted subjects show "N/A" (ExemptCell), absences show "ABS" in
// amber, blanks show "—"; the Missing Records count matches the screen.
//
// react-to-print: the parent (BroadsheetDetail) forwards a ref into this
// component and sets the printer's page size from the same layout.
// ─────────────────────────────────────────────────────────────────────────────

import { forwardRef, Fragment, useMemo, type CSSProperties } from "react";

import { useBroadsheetDetails } from "../context/BroadsheetDetailsProvider";
import {
  DEFAULT_BROADSHEET_SORT,
  sortStudents,
  type BroadsheetSort,
} from "../broadsheetsort";
import {
  buildSubjectTeacherRows,
  teacherDisplayName,
  type SubjectTeacherRow,
} from "../broadsheetteachers";
import {
  describePassRuleCriterion,
  describePassRuleSubject,
} from "../passrule";
import {
  columnWidthsMm,
  DEFAULT_PRINT_LAYOUT,
  fontPx,
  resolvePrintDensity,
  rowMm,
  everyPageColumns,
  firstPageColumns,
  planPages,
  planSummaryColumns,
  PRINT_FONT_PX,
  PRINT_REFERENCE_MM,
  detailsTableMm,
  gradingTableMm,
  paginateTeacherRows,
  referenceRowMm,
  teacherRowMm,
  teacherTableRoomMm,
  PRINT_ROW_MM,
  rowsPerSheet,
  subjectHeaderFits,
  subjectStaticColumns,
  unitColumnWeights,
  usableWidthMm,
  type PrintLayoutKey,
  type StudentColumnKey,
  type SummaryColumnPlan,
} from "../printlayout";
import { personName } from "@/lib/Personname";
import { termDisplayName } from "@/lib/Termname";
import { findMissingRecords, isExempted } from "@/lib/Missingrecords";
import ExemptCell from "./ExemptCell";
import BroadsheetLegend, { LEGEND_ENTRIES } from "./BroadsheetLegend";

// Shared cell classes. Body cells stay on one line (see "Fitting the page").
const HEAD_CELL =
  "border border-indigo-300 px-0.5 text-center font-semibold leading-tight";
const BODY_CELL =
  "border border-slate-300 px-0.5 text-center whitespace-nowrap overflow-hidden text-ellipsis";

// Cells of the reference page's tables. The line height (4.2mm) and padding
// (0.8mm top and bottom, about 1mm a side) match PRINT_REFERENCE_MM's textLine,
// cellPadding and cellPaddingX, so planned row heights are the printed ones.
const REFERENCE_CELL =
  "border border-slate-300 px-1 py-[0.8mm] leading-[4.2mm]";

// The thicker borders at the edges of each subject group (and before the
// summary columns), in the same colours as HEAD_CELL and BODY_CELL borders.
// Their 2px width is GROUP_BORDER_PX in ../printlayout.ts, which the column
// widths allow for.
const GROUP_START_HEAD = "border-l-2 border-l-indigo-300";
const GROUP_END_HEAD = "border-r-2 border-r-indigo-300";
const GROUP_START_BODY = "border-l-2 border-l-slate-300";
const GROUP_END_BODY = "border-r-2 border-r-slate-300";

// The group-edge classes for one cell of a subject group: its first cell
// gets the left edge, its last cell the right edge.
function groupEdge(index: number, count: number, head: boolean): string {
  const edges: string[] = [];
  if (index === 0) edges.push(head ? GROUP_START_HEAD : GROUP_START_BODY);
  if (index === count - 1) edges.push(head ? GROUP_END_HEAD : GROUP_END_BODY);
  return edges.join(" ");
}

const mm = (value: number) => `${value}mm`;

function chunk<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [[]];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    chunks.push(items.slice(i, i + size));
  return chunks;
}

interface PrintableBroadsheetProps {
  // The order chosen with the Sort button: what is printed follows the screen.
  sort?: BroadsheetSort;
  // The paper chosen from the Print menu.
  layoutKey?: PrintLayoutKey;
  // Subjects per full page chosen in the Print settings; null keeps the
  // code-defined layout.
  subjectsPerPage?: number | null;
}

const PrintableBroadsheet = forwardRef<
  HTMLDivElement,
  PrintableBroadsheetProps
>(function PrintableBroadsheet(
  {
    sort = DEFAULT_BROADSHEET_SORT,
    layoutKey = DEFAULT_PRINT_LAYOUT,
    subjectsPerPage = null,
  },
  ref,
) {
  const { arm, students, subjects, classResult } = useBroadsheetDetails();

  // Students in the chosen order, by their academic total or class position.
  const sortedStudents = useMemo(() => {
    const totals: Record<string, number> = {};
    const positions: Record<string, number> = {};
    for (const [studentId, result] of Object.entries(classResult.students)) {
      totals[studentId] = result.total_score;
      positions[studentId] = result.position;
    }
    return sortStudents(students, sort, totals, positions);
  }, [students, classResult, sort]);

  // Ordered units + subjects — same order as the on-screen view.
  const units = useMemo(() => {
    const list = arm?.cognitive_assessment_format?.units ?? [];
    return [...list].sort((a, b) => a.display_order - b.display_order);
  }, [arm?.cognitive_assessment_format]);

  const orderedSubjects = useMemo(
    () =>
      [...subjects].sort((a, b) =>
        a.definition.name.localeCompare(b.definition.name),
      ),
    [subjects],
  );

  // Each student's serial number in the chosen order.
  const serialNumbers = useMemo(
    () =>
      new Map(sortedStudents.map((student, index) => [student.id, index + 1])),
    [sortedStudents],
  );

  const teacherRows = useMemo(
    () => (arm ? buildSubjectTeacherRows(subjects, arm.id) : []),
    [subjects, arm],
  );

  // Don't render anything if the data isn't ready or the arm has no
  // subjects/units. (react-to-print will simply produce a blank sheet.)
  if (!arm || units.length === 0 || orderedSubjects.length === 0) {
    return <div ref={ref} />;
  }

  // ── The plan ─────────────────────────────────────────────────────────────
  // The paper at the chosen density, and the cap on subjects per page.
  const { layout, maxPerPage } = resolvePrintDensity(
    layoutKey,
    units.map((unit) => unit.abbr),
    orderedSubjects.length,
    subjectsPerPage,
  );
  const studentColumns = everyPageColumns(layout);
  const firstColumns = firstPageColumns(layout);
  const staticColumns = subjectStaticColumns(layout);
  // Cells in one subject group: its units, then TOTAL and GRADE.
  const groupSize = units.length + staticColumns.length;
  const grades = arm.cog_grading_format?.grades ?? [];
  const summaryColumns = planSummaryColumns(
    layout,
    grades.map((grade) => grade.symbol),
    orderedSubjects.length,
  );
  const unitWeights = unitColumnWeights(
    layout,
    units.map((unit) => unit.abbr),
  );
  const printPlan = planPages(
    layout,
    orderedSubjects.length,
    unitWeights,
    summaryColumns,
    maxPerPage,
  );
  // Each page's subjects (in order) and summary columns. A page's subjects
  // start where the previous pages' subjects end.
  const scorePages = printPlan.pages.map((page, pageIndex) => {
    const start = printPlan.pages
      .slice(0, pageIndex)
      .reduce((count, previous) => count + previous.subjectCount, 0);
    return {
      subjects: orderedSubjects.slice(start, start + page.subjectCount),
      summaryColumns: page.summaryColumns,
    };
  });
  const studentChunks = chunk(sortedStudents, rowsPerSheet(layout));

  // The reference page's subject-teacher list, split across its sheets.
  const passRuleSentences = arm.pass_rule
    ? [
        describePassRuleCriterion(arm.pass_rule),
        ...arm.pass_rule.subjects.map((subject) =>
          describePassRuleSubject(arm.pass_rule!, subject),
        ),
      ]
    : [
        "No pass rule is configured; pass/fail decisions use the default threshold.",
      ];
  // The details table's rows (each a list of lines), for its height.
  const classTeachersText = `Class teacher: ${
    teacherDisplayName(arm.class_teacher) ?? "Not assigned"
  } · Assistant class teacher: ${
    teacherDisplayName(arm.ass_class_teacher) ?? "Not assigned"
  }`;
  const detailsTopMm =
    gradingTableMm() +
    PRINT_REFERENCE_MM.sectionGap +
    detailsTableMm(layout, [
      [...(arm.pass_rule ? [arm.pass_rule.name] : []), ...passRuleSentences],
      [classTeachersText],
      LEGEND_ENTRIES.map((entry) => `${entry.abbreviation} ${entry.meaning}`),
    ]) +
    PRINT_REFERENCE_MM.sectionGap;

  // Subject-teacher rows sized to their text, shared evenly between the
  // side-by-side tables on each sheet.
  const teachersText = (row: SubjectTeacherRow) =>
    row.teachers.length > 0
      ? row.teachers
          .map((teacher) =>
            teacher.publicId
              ? `${teacher.name} (${teacher.publicId})`
              : teacher.name,
          )
          .join(", ")
      : "No teacher assigned";
  const teacherRowHeights = teacherRows.map((row) =>
    teacherRowMm(layout, row.name, teachersText(row)),
  );
  const teacherSheets = paginateTeacherRows(
    layout,
    teacherRowHeights,
    teacherTableRoomMm(layout, detailsTopMm),
    teacherTableRoomMm(layout, 0),
  );

  const totalPages = scorePages.length + 1;
  // e.g. "JSS 1 A: First Term · 2026/2027 Broadsheet". termDisplayName adds
  // "Term" only when the term's name lacks it; the session follows the term,
  // joined with " · " as elsewhere in the app.
  const term = arm.level.section.term;
  const termLabel = term
    ? [termDisplayName(term.name), term.session?.name]
        .filter(Boolean)
        .join(" · ")
    : "Term";
  const title = `${arm.level.section.abbr} ${arm.level.abbr} ${arm.abbr}: ${termLabel} Broadsheet`;

  // Score sheets use the density's text size; the reference page keeps
  // the normal size.
  const sheetStyle: CSSProperties = {
    width: mm(usableWidthMm(layout)),
    fontSize: `${fontPx(layout, "body")}px`,
  };
  const referenceSheetStyle: CSSProperties = {
    width: mm(usableWidthMm(layout)),
    fontSize: `${PRINT_FONT_PX.body}px`,
  };

  // Every sheet after the first starts on a new piece of paper.
  let sheetCount = 0;
  const nextSheetClass = () => (sheetCount++ > 0 ? "break-before-page" : "");

  return (
    <div ref={ref} className="text-black">
      {scorePages.map(
        (
          { subjects: pageSubjects, summaryColumns: pageSummary },
          pageIndex,
        ) => {
          const isFirstPage = pageIndex === 0;
          const pageWeights = [
            ...studentColumns.map((c) => c.weight),
            ...(isFirstPage ? firstColumns.map((c) => c.weight) : []),
            ...pageSubjects.flatMap(() => [
              ...unitWeights,
              ...staticColumns.map((c) => c.weight),
            ]),
            ...pageSummary.map((c) => c.weight),
          ];
          // Spare width goes to FULL NAME, so the table spans the page.
          const pageWidths = columnWidthsMm(
            layout,
            pageWeights,
            studentColumns.findIndex((c) => c.key === "name"),
          );
          const tableWidthMm = pageWidths.reduce((a, b) => a + b, 0);

          return studentChunks.map((sheetStudents, sheetIndex) => (
            <div
              key={`page-${pageIndex}-sheet-${sheetIndex}`}
              data-print-sheet="scores"
              className={nextSheetClass()}
              style={sheetStyle}
            >
              <SheetTitle
                title={title}
                page={pageIndex + 1}
                totalPages={totalPages}
                continued={sheetIndex > 0}
              />
              {isFirstPage && sheetIndex === 0 && printPlan.overflows && (
                <p className="mb-1 text-rose-700">
                  Some subjects are wider than this paper allows. Choose A3 or
                  landscape for a better fit.
                </p>
              )}

              {/* The font size is set on the table too: in a document without
                  a doctype ("quirks mode") tables don't inherit it. */}
              <table
                className="mx-auto table-fixed border-collapse"
                style={{
                  width: mm(tableWidthMm),
                  fontSize: `${fontPx(layout, "body")}px`,
                }}
              >
                <colgroup>
                  {pageWidths.map((width, i) => (
                    <col key={i} style={{ width: mm(width) }} />
                  ))}
                </colgroup>

                <thead style={{ fontSize: `${fontPx(layout, "header")}px` }}>
                  <tr
                    className="bg-indigo-900 text-white"
                    style={{ height: mm(rowMm(layout, "subjectHeader")) }}
                  >
                    {studentColumns.map((column) => (
                      <th key={column.key} rowSpan={2} className={HEAD_CELL}>
                        {column.label}
                      </th>
                    ))}
                    {isFirstPage &&
                      firstColumns.map((column) => (
                        <th key={column.key} rowSpan={2} className={HEAD_CELL}>
                          {column.label}
                        </th>
                      ))}
                    {pageSubjects.map((subject) => (
                      <th
                        key={subject.id}
                        colSpan={groupSize}
                        className={`${HEAD_CELL} ${GROUP_START_HEAD} ${GROUP_END_HEAD}`}
                      >
                        <span className="line-clamp-2 wrap-break-word">
                          {subjectHeaderFits(
                            layout,
                            subject.definition.name,
                            unitWeights,
                          )
                            ? subject.definition.name
                            : subject.definition.abbr}
                        </span>
                      </th>
                    ))}
                    {pageSummary.map((column, i) => (
                      <th
                        key={column.key}
                        rowSpan={2}
                        className={`${HEAD_CELL} ${i === 0 ? GROUP_START_HEAD : ""}`}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                  <tr
                    className="bg-indigo-900 text-white"
                    style={{ height: mm(rowMm(layout, "unitHeader")) }}
                  >
                    {pageSubjects.map((subject) => (
                      <Fragment key={`units-${subject.id}`}>
                        {[
                          ...units.map((unit) => ({
                            key: unit.id,
                            label: unit.abbr,
                          })),
                          ...staticColumns,
                        ].map((column, i) => (
                          <th
                            key={column.key}
                            className={`${HEAD_CELL} ${groupEdge(i, groupSize, true)}`}
                          >
                            {column.label}
                          </th>
                        ))}
                      </Fragment>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {sheetStudents.map((student) => {
                    const rowNumber = serialNumbers.get(student.id) ?? 0;
                    const studentResult = classResult.students[student.id];
                    return (
                      <tr
                        key={student.id}
                        className={
                          rowNumber % 2 === 1 ? "bg-white" : "bg-slate-50"
                        }
                        style={{ height: mm(rowMm(layout, "body")) }}
                      >
                        {[
                          ...studentColumns,
                          ...(isFirstPage ? firstColumns : []),
                        ].map((column) => (
                          <td
                            key={column.key}
                            className={`${BODY_CELL} ${column.key === "name" ? "text-left px-1" : ""}`}
                          >
                            {studentColumnValue(column.key, student, rowNumber)}
                          </td>
                        ))}

                        {pageSubjects.map((subject) => {
                          const subjectResult =
                            studentResult?.subjects[subject.id];
                          if (isExempted(subject, student.id)) {
                            return (
                              <Fragment key={`${student.id}-${subject.id}`}>
                                {[
                                  ...units.map((unit) => unit.id),
                                  ...staticColumns.map((c) => c.key),
                                ].map((cellKey, i) => (
                                  <td
                                    key={cellKey}
                                    className={`${BODY_CELL} ${groupEdge(i, groupSize, false)}`}
                                  >
                                    <ExemptCell />
                                  </td>
                                ))}
                              </Fragment>
                            );
                          }
                          return (
                            <Fragment key={`${student.id}-${subject.id}`}>
                              {units.map((unit, unitIndex) => {
                                // `scores` follows the sorted-unit order.
                                const raw = subjectResult?.scores[unitIndex];
                                return (
                                  <td
                                    key={unit.id}
                                    className={`${BODY_CELL} ${groupEdge(unitIndex, groupSize, false)}`}
                                  >
                                    {raw === -1 ? (
                                      <span className="text-amber-700">
                                        ABS
                                      </span>
                                    ) : (
                                      (raw ?? "—")
                                    )}
                                  </td>
                                );
                              })}
                              {staticColumns.map((column, i) => (
                                <td
                                  key={column.key}
                                  className={`${BODY_CELL} ${column.key === "total" ? "font-semibold" : ""} ${groupEdge(units.length + i, groupSize, false)}`}
                                >
                                  {column.key === "total"
                                    ? (subjectResult?.total ?? "—")
                                    : (subjectResult?.grade_symbol ?? "—")}
                                </td>
                              ))}
                            </Fragment>
                          );
                        })}

                        {pageSummary.map((column, i) => (
                          <td
                            key={column.key}
                            className={`${BODY_CELL} ${i === 0 ? GROUP_START_BODY : ""}`}
                            style={
                              column.key === "grades"
                                ? {
                                    fontSize: `${fontPx(layout, "gradeSummary")}px`,
                                  }
                                : undefined
                            }
                          >
                            <SummaryValue
                              column={column}
                              studentResult={studentResult}
                              missingCount={
                                column.key === "missing"
                                  ? findMissingRecords(
                                      student.id,
                                      orderedSubjects,
                                      units,
                                      studentResult,
                                    ).length
                                  : 0
                              }
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ));
        },
      )}

      {/* ── Reference page ──────────────────────────────────────────── */}
      {teacherSheets.map((sheetColumns, sheetIndex) => (
        <div
          key={`reference-${sheetIndex}`}
          data-print-sheet="reference"
          className={nextSheetClass()}
          style={referenceSheetStyle}
        >
          <SheetTitle
            title={title}
            page={totalPages}
            totalPages={totalPages}
            continued={sheetIndex > 0}
          />

          {sheetIndex === 0 && (
            <>
              <GradingTable grades={grades} />
              <DetailsTable
                rows={[
                  {
                    label: "Pass rule",
                    content: (
                      <>
                        {arm.pass_rule && (
                          <p className="font-semibold">{arm.pass_rule.name}</p>
                        )}
                        {passRuleSentences.map((sentence) => (
                          <p key={sentence}>{sentence}</p>
                        ))}
                      </>
                    ),
                  },
                  {
                    label: "Class teachers",
                    content: (
                      <p>
                        <span className="text-slate-500">Class teacher: </span>
                        {teacherDisplayName(arm.class_teacher) ??
                          "Not assigned"}
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-500">
                          Assistant class teacher:{" "}
                        </span>
                        {teacherDisplayName(arm.ass_class_teacher) ??
                          "Not assigned"}
                      </p>
                    ),
                  },
                  { label: "Key", content: <BroadsheetLegend /> },
                ]}
              />
            </>
          )}

          <SectionHeading>
            Subject teachers{sheetIndex > 0 ? " (continued)" : ""}
          </SectionHeading>
          <div
            className="grid items-start"
            style={{
              gridTemplateColumns: `repeat(${layout.referenceListColumns}, minmax(0, 1fr))`,
              columnGap: mm(PRINT_REFERENCE_MM.tableColumnGap),
            }}
          >
            {sheetColumns.map((rowIndexes, columnIndex) =>
              rowIndexes.length > 0 ? (
                <TeacherTable
                  key={columnIndex}
                  rows={rowIndexes.map((i) => ({
                    row: teacherRows[i],
                    heightMm: teacherRowHeights[i],
                  }))}
                />
              ) : (
                <div key={columnIndex} />
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
});

export default PrintableBroadsheet;

// ── SheetTitle ───────────────────────────────────────────────────────────────
// The title line at the top of every sheet.
function SheetTitle({
  title,
  page,
  totalPages,
  continued,
}: {
  title: string;
  page: number;
  totalPages: number;
  continued: boolean;
}) {
  return (
    <div
      className="flex items-center justify-center font-bold"
      style={{
        height: mm(PRINT_ROW_MM.title),
        fontSize: `${PRINT_FONT_PX.title}px`,
      }}
    >
      {title} (Page {page} of {totalPages}
      {continued ? ", continued" : ""})
    </div>
  );
}

// ── studentColumnValue ───────────────────────────────────────────────────────
// The value of one student column (SN, FULL NAME, ID, SEX), whichever list
// (every page or first page only) the column is in.
function studentColumnValue(
  key: StudentColumnKey,
  student: ArmStudent,
  rowNumber: number,
): React.ReactNode {
  switch (key) {
    case "sn":
      return rowNumber;
    case "name":
      return personName(student);
    case "id":
      return student.public_id ?? "—";
    case "sex":
      return student.gender ?? "—";
  }
}

// ── SummaryValue ─────────────────────────────────────────────────────────────
// One summary cell's value, by column. Values match the on-screen summary.
function SummaryValue({
  column,
  studentResult,
  missingCount,
}: {
  column: SummaryColumnPlan;
  studentResult: StudentAssessmentResult | undefined;
  missingCount: number;
}) {
  switch (column.key) {
    case "subjects":
      return <>{studentResult?.subject_count ?? 0}</>;
    case "missing":
      // Red when above zero; no link icon, since paper can't be clicked.
      return missingCount > 0 ? (
        <span className="font-semibold text-rose-700">{missingCount}</span>
      ) : (
        <>0</>
      );
    case "total":
      return (
        <span className="font-semibold">{studentResult?.total_score ?? 0}</span>
      );
    case "obtainable":
      return <>{studentResult?.total_score_obtainable ?? 0}</>;
    case "average":
      return <>{studentResult?.average.toFixed(2) ?? "—"}</>;
    case "position":
      return <>{studentResult?.position ?? "—"}</>;
    case "grades": {
      // Count of each grade across the student's subjects, e.g. "A:3 B:4".
      const tally: Record<string, number> = {};
      for (const subjectResult of Object.values(
        studentResult?.subjects ?? {},
      )) {
        const symbol = subjectResult.grade_symbol ?? "—";
        tally[symbol] = (tally[symbol] ?? 0) + 1;
      }
      const text = Object.entries(tally)
        .map(([symbol, count]) => `${symbol}:${count}`)
        .join(" ");
      return <>{text || "—"}</>;
    }
    case "decision":
      return <>{studentResult?.decision ?? "—"}</>;
  }
}

// ── Reference page pieces ────────────────────────────────────────────────────

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="flex items-end font-bold text-indigo-900 uppercase tracking-wide"
      style={{
        height: mm(PRINT_REFERENCE_MM.sectionHeading),
        fontSize: `${PRINT_FONT_PX.header}px`,
      }}
    >
      {children}
    </h2>
  );
}

// The academic grading system: the grade letters, then each band's score
// range and remark in one two-line cell.
function GradingTable({ grades }: { grades: ArmGradingFormatGrade[] }) {
  const ordered = [...grades].sort((a, b) => b.high - a.high);
  const r = PRINT_REFERENCE_MM;
  return (
    <div style={{ marginBottom: mm(r.sectionGap) }}>
      {ordered.length === 0 ? (
        <p className="text-slate-500">
          No academic grading system is configured.
        </p>
      ) : (
        <table
          className="table-fixed border-collapse w-full"
          style={{ fontSize: `${PRINT_FONT_PX.body}px` }}
        >
          <colgroup>
            <col style={{ width: mm(r.labelColumn) }} />
          </colgroup>
          <tbody>
            <tr
              style={{ height: mm(r.headerRow) }}
              className="bg-indigo-900 text-white"
            >
              <th className={`${HEAD_CELL} text-left px-1`}>Grading</th>
              {ordered.map((grade) => (
                <th key={grade.id} className={HEAD_CELL}>
                  {grade.symbol}
                </th>
              ))}
            </tr>
            <tr style={{ height: mm(referenceRowMm(2)) }}>
              <th
                className={`${REFERENCE_CELL} text-left font-semibold text-slate-600`}
              >
                Score · Remark
              </th>
              {ordered.map((grade) => (
                <td key={grade.id} className={`${REFERENCE_CELL} text-center`}>
                  <span className="block tabular-nums">
                    {grade.low === grade.high
                      ? grade.low
                      : `${grade.low}–${grade.high}`}
                  </span>
                  <span className="block truncate text-slate-600">
                    {grade.remark}
                  </span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}

// The details table: one full-width row per item (pass rule, class teachers,
// key), with its label in a narrow left column.
function DetailsTable({
  rows,
}: {
  rows: { label: string; content: React.ReactNode }[];
}) {
  const r = PRINT_REFERENCE_MM;
  return (
    <table
      className="table-fixed border-collapse w-full"
      style={{
        fontSize: `${PRINT_FONT_PX.body}px`,
        marginBottom: mm(r.sectionGap),
      }}
    >
      <colgroup>
        <col style={{ width: mm(r.labelColumn) }} />
        <col />
      </colgroup>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th
              className={`${REFERENCE_CELL} bg-slate-50 text-left align-top font-semibold text-indigo-900`}
            >
              {row.label}
            </th>
            <td className={`${REFERENCE_CELL} align-top`}>{row.content}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// One of the side-by-side subject-teacher tables: Subject | Teachers, each row
// as tall as the planner measured it (at most maxTeacherLines lines: 4).
function TeacherTable({
  rows,
}: {
  rows: { row: SubjectTeacherRow; heightMm: number }[];
}) {
  const r = PRINT_REFERENCE_MM;
  return (
    <table
      className="table-fixed border-collapse w-full"
      style={{ fontSize: `${PRINT_FONT_PX.body}px` }}
    >
      <colgroup>
        <col style={{ width: `${r.subjectShare * 100}%` }} />
        <col />
      </colgroup>
      <thead>
        <tr
          style={{ height: mm(r.headerRow) }}
          className="bg-indigo-900 text-white"
        >
          <th className={`${HEAD_CELL} text-left px-1`}>Subject</th>
          <th className={`${HEAD_CELL} text-left px-1`}>Teachers</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ row, heightMm }, index) => (
          <tr
            key={row.id}
            className={index % 2 === 1 ? "bg-slate-50" : "bg-white"}
            style={{ height: mm(heightMm) }}
          >
            <td className={`${REFERENCE_CELL} align-top font-semibold`}>
              <span className="line-clamp-4 wrap-break-word">{row.name}</span>
            </td>
            <td className={`${REFERENCE_CELL} align-top text-slate-700`}>
              <span className="line-clamp-4 wrap-break-word">
                {row.teachers.length > 0 ? (
                  row.teachers.map((teacher, i) => (
                    <Fragment key={teacher.id}>
                      {i > 0 && ", "}
                      {teacher.name}
                      {teacher.publicId && (
                        <span className="text-slate-400">
                          {" "}
                          ({teacher.publicId})
                        </span>
                      )}
                    </Fragment>
                  ))
                ) : (
                  <span className="italic text-slate-400">
                    No teacher assigned
                  </span>
                )}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
