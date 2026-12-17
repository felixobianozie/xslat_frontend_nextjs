// ─────────────────────────────────────────────────────────────────────────────
// printlayout.ts
//
// Configuration and planning for the printed broadsheet. Everything that
// decides how the printout is laid out lives in the CONFIGURATION section;
// the PLANNING functions below it only read those values. To change a page's
// capacity, a column's width or add a paper layout, edit the configuration —
// the calculation adapts on its own.
//
// Column model:
//   Widths are measured in "column units". A standard narrow column (one
//   assessment unit, such as CA1) is 1 unit; wider columns have a larger
//   weight. Each paper layout states how many units fit across its usable
//   width (columnCapacity), so one unit is usableWidth / columnCapacity mm.
//
//   Column categories:
//     EVERY_PAGE_COLUMNS      on every score page (SN, FULL NAME, ID, SEX)
//     FIRST_PAGE_COLUMNS      on the first score page only (none by default)
//   Both lists draw from the same student columns, so a column moves between
//   them by editing the lists alone.
//     SUBJECT_STATIC_COLUMNS  after each subject's units (TOTAL, GRADE)
//     SUMMARY_COLUMNS         on the last score page only (Subjects Taken …
//                             Decision)
//   The printout draws its headers and cells from these same lists, so the
//   calculation and what is printed can never disagree.
//
//   Widths adapt to the school's own configuration: every column inside a
//   subject is wide enough for the widest value it can show ("ABS", "N/A",
//   "100"; see valueColumnMinWeight), each assessment-unit column is also
//   wide enough for its label ("EXAM" needs more than "CA1"), and Grades
//   Summary is wide enough for the longest summary the grading format allows.
//
//   Whatever width is left on a page after every column is sized goes to
//   FULL NAME (see columnWidthsMm), so every table spans the full usable
//   width: margins stay even on every page and names are cut far less.
//
//   Borders: each subject group has a thicker border (GROUP_BORDER_PX) on both
//   sides, through the header and every row. Collapsed borders sit half inside
//   the cells either side, so the minimum widths allow for it. If the summary columns are
//   too wide to share a page with FULL NAME, they are split across the final
//   pages.
//
// Row model:
//   Every printed row has a fixed height (in mm), and body rows are one line
//   (long names end in "…"). rowsPerSheet() divides the page's usable height
//   by those heights, so the number of students per sheet is known before
//   printing and every sheet — including continuation sheets — can carry its
//   own title, "Page X of N" and "continued" marker.
//
// Density ("subjects per page"):
//   Every layout has a scale (1 = the code-defined layout). Text sizes, table
//   row heights and the widths of columns that hold text are the base values
//   below times the scale (see fontPx, rowMm, everyPageColumns), so a smaller
//   scale makes every column narrower and lets more subjects fit on a page. densityOptions() lists, for an arm's own assessment units
//   and subjects, the subjects-per-page values the printout can offer and the
//   largest scale that achieves each; PRINT_DENSITY sets the limits.
//
// Broadsheets print in landscape only (A4 and A3).
//
// The fit is checked by automated print tests with worst-case data for every
// layout and density; the defaults below are the values those tests confirm.
// ─────────────────────────────────────────────────────────────────────────────

// ═══ CONFIGURATION ═══════════════════════════════════════════════════════════

export type PrintLayoutKey = "a4-landscape" | "a3-landscape";

export interface PrintLayout {
  key: PrintLayoutKey;
  label: string;
  // The CSS @page size, e.g. "A4 landscape".
  pageCss: string;
  // The page's width and height as printed (already rotated for landscape).
  pageWidthMm: number;
  pageHeightMm: number;
  marginMm: number;
  // Column units that fit across the usable width (see "Column model").
  columnCapacity: number;
  // Side-by-side subject-teacher tables on the reference page.
  referenceListColumns: number;
  // Density: text sizes and table row heights are multiplied by this
  // (1 = the code-defined layout; see withDensity).
  scale: number;
}

const MARGIN_MM = 10;

export const PRINT_LAYOUTS: Record<PrintLayoutKey, PrintLayout> = {
  "a4-landscape": {
    key: "a4-landscape",
    label: "A4 · Landscape",
    pageCss: "A4 landscape",
    pageWidthMm: 297,
    pageHeightMm: 210,
    marginMm: MARGIN_MM,
    columnCapacity: 44,
    referenceListColumns: 2,
    scale: 1,
  },
  "a3-landscape": {
    key: "a3-landscape",
    label: "A3 · Landscape",
    pageCss: "A3 landscape",
    pageWidthMm: 420,
    pageHeightMm: 297,
    marginMm: MARGIN_MM,
    columnCapacity: 63,
    referenceListColumns: 3,
    scale: 1,
  },
};

// The order the layouts appear in the selector.
export const PRINT_LAYOUT_ORDER: PrintLayoutKey[] = [
  "a4-landscape",
  "a3-landscape",
];

export const DEFAULT_PRINT_LAYOUT: PrintLayoutKey = "a4-landscape";

// Text sizes, in px, at scale 1. The title keeps its size at every density;
// the others follow the layout's scale (see fontPx).
export const PRINT_FONT_PX = {
  title: 14,
  body: 10,
  header: 9,
  gradeSummary: 9,
};

// Row heights, in mm, at scale 1. The title keeps its height at every
// density; the table rows follow the layout's scale (see rowMm).
export const PRINT_ROW_MM = {
  title: 9, // the sheet title line
  subjectHeader: 8, // subject names (up to two lines)
  unitHeader: 5, // CA1 / CA2 / EXAM / T / G
  body: 5, // one student
};

// Density limits for "subjects per page".
export const PRINT_DENSITY = {
  // Smallest and largest scale (body text 8.5px … 11.5px at the base 10px).
  minScale: 0.85,
  maxScale: 1.15,
  // Scales tried between the limits.
  scaleStep: 0.01,
  // How many subjects-per-page values to offer below and above the default.
  stepsBelowDefault: 2,
  stepsAboveDefault: 2,
};

// The reference page, in mm. Top to bottom: the grading table (grade letters,
// then each band's range and remark), the details table (one full-width row
// each for the pass rule, the class teachers and the key), then the subject
// teachers in side-by-side tables (referenceListColumns of them).
export const PRINT_REFERENCE_MM = {
  sectionHeading: 6, // the "Subject teachers" heading
  sectionGap: 3, // space between the grading table, details and subject teachers
  textLine: 4.2, // one line of text at the body size
  cellPadding: 1.6, // top + bottom padding inside a table cell
  rowBorder: 0.3, // a row's share of the cell borders (1px)
  headerRow: 5.5, // a table's header row (grade letters; Subject | Teachers)
  labelColumn: 30, // the label column of the grading and details tables
  cellPaddingX: 2, // left + right padding inside a table cell
  tableColumnGap: 4, // space between side-by-side subject-teacher tables
  subjectShare: 0.34, // the Subject column's share of a subject-teacher table
  maxTeacherLines: 4, // lines a subject-teacher row may take (then "…")
};

// Room kept free at the bottom of every sheet, in mm, so rounding in the
// printer driver can never push the last row onto a new sheet.
export const PRINT_SAFETY_MM = 4;

// Average width of a character as a fraction of the font size, for regular
// and bold text. Used to size columns to their text before printing.
export const APPROX_CHAR_WIDTH_EM = 0.62;
export const APPROX_BOLD_CHAR_WIDTH_EM = 0.7;

// Horizontal padding allowed for inside a cell (both sides together), in mm,
// at scale 1. It follows the density, but never drops below
// MIN_CELL_PADDING_MM: the printout's real padding (px-0.5, 2px a side).
export const CELL_PADDING_MM = 1.5;
export const MIN_CELL_PADDING_MM = 1.1;

// Width kept back from the columns, in mm, for the table's outer border,
// which collapsed borders add outside the column widths.
export const TABLE_BORDER_ALLOWANCE_MM = 1;

// Thickness of the border on both sides of each subject group, in px.
export const GROUP_BORDER_PX = 2;

// The widest values a cell inside a subject can show, with the text style
// each is printed in: absent ("ABS", small bold), exempted ("N/A") and a
// three-digit score or total (bold). Sizes are at scale 1.
export const SUBJECT_CELL_VALUES = [
  { text: "ABS", sizePx: 9, bold: true },
  { text: "N/A", sizePx: 10, bold: false },
  { text: "100", sizePx: 10, bold: true },
];

// The columns that describe the student, drawn on score pages.
export type StudentColumnKey = "sn" | "name" | "id" | "sex";
export type SubjectStaticColumnKey = "total" | "grade";
export type SummaryColumnKey =
  | "subjects"
  | "missing"
  | "total"
  | "obtainable"
  | "average"
  | "position"
  | "grades"
  | "decision";

export interface PrintColumn<K extends string> {
  key: K;
  label: string;
  // Width in column units (see "Column model").
  weight: number;
}

export const EVERY_PAGE_COLUMNS: PrintColumn<StudentColumnKey>[] = [
  { key: "sn", label: "SN", weight: 1 },
  { key: "name", label: "FULL NAME", weight: 6 },
  { key: "id", label: "ID", weight: 3 },
  { key: "sex", label: "SEX", weight: 1 },
];

// Student columns shown on the first score page only, after
// EVERY_PAGE_COLUMNS. Empty: every student column repeats on every page.
export const FIRST_PAGE_COLUMNS: PrintColumn<StudentColumnKey>[] = [];

// Minimum width of an assessment-unit column (CA1, CA2, EXAM …); a longer
// label widens its column (see unitColumnWeights).
export const UNIT_COLUMN_WEIGHT = 1;

// Both are at least the value minimum (valueColumnMinWeight), which already
// fits a bold three-digit total at every density.
export const SUBJECT_STATIC_COLUMNS: PrintColumn<SubjectStaticColumnKey>[] = [
  { key: "total", label: "T", weight: 1 },
  { key: "grade", label: "G", weight: 1 },
];

// Each weight is a minimum: planSummaryColumns widens a column to fit the
// longest word of its label (labels wrap between words, never inside one),
// and Grades Summary to fit the longest summary the grading format allows.
export const SUMMARY_COLUMNS: PrintColumn<SummaryColumnKey>[] = [
  { key: "subjects", label: "SUBJECTS TAKEN", weight: 2 },
  { key: "missing", label: "MISSING RECORDS", weight: 2 },
  { key: "total", label: "OVERALL TOTAL", weight: 2 },
  { key: "obtainable", label: "TOTAL OBTAINABLE", weight: 2.5 },
  { key: "average", label: "AVG", weight: 2 },
  { key: "position", label: "POS", weight: 1.5 },
  { key: "grades", label: "GRADES", weight: 4 },
  { key: "decision", label: "DEC", weight: 2 },
];

// ═══ PLANNING ════════════════════════════════════════════════════════════════

const sumWeights = (columns: { weight: number }[]) =>
  columns.reduce((total, column) => total + column.weight, 0);

// A text size, in px, at the layout's density. The title is not scaled.
export function fontPx(
  layout: PrintLayout,
  kind: keyof typeof PRINT_FONT_PX,
): number {
  return kind === "title"
    ? PRINT_FONT_PX.title
    : PRINT_FONT_PX[kind] * layout.scale;
}

// A row height, in mm, at the layout's density. The title is not scaled.
export function rowMm(
  layout: PrintLayout,
  kind: keyof typeof PRINT_ROW_MM,
): number {
  return kind === "title"
    ? PRINT_ROW_MM.title
    : PRINT_ROW_MM[kind] * layout.scale;
}

// The layout at another density.
export function withDensity(layout: PrintLayout, scale: number): PrintLayout {
  return { ...layout, scale };
}

// The cell padding allowance at the layout's density.
export function cellPaddingMm(layout: PrintLayout): number {
  return Math.max(MIN_CELL_PADDING_MM, CELL_PADDING_MM * layout.scale);
}

// A configured text-column weight at the layout's density: columns that hold
// text narrow or widen with it, so a denser setting frees room on every page.
function scaledWeight(layout: PrintLayout, weight: number): number {
  return Math.ceil(weight * layout.scale * 4) / 4;
}

// The student columns at the layout's density.
export function everyPageColumns(
  layout: PrintLayout,
): PrintColumn<StudentColumnKey>[] {
  return EVERY_PAGE_COLUMNS.map((c) => ({
    ...c,
    weight: scaledWeight(layout, c.weight),
  }));
}
export function firstPageColumns(
  layout: PrintLayout,
): PrintColumn<StudentColumnKey>[] {
  return FIRST_PAGE_COLUMNS.map((c) => ({
    ...c,
    weight: scaledWeight(layout, c.weight),
  }));
}

export function usableWidthMm(layout: PrintLayout): number {
  return layout.pageWidthMm - 2 * layout.marginMm;
}

export function usableHeightMm(layout: PrintLayout): number {
  return layout.pageHeightMm - 2 * layout.marginMm;
}

// Width of one column unit, in mm.
export function columnUnitMm(layout: PrintLayout): number {
  return (
    (usableWidthMm(layout) - TABLE_BORDER_ALLOWANCE_MM) / layout.columnCapacity
  );
}

// Students that fit on one score sheet, under the title and both header rows.
export function rowsPerSheet(layout: PrintLayout): number {
  const forRows =
    usableHeightMm(layout) -
    rowMm(layout, "title") -
    rowMm(layout, "subjectHeader") -
    rowMm(layout, "unitHeader") -
    PRINT_SAFETY_MM;
  return Math.max(1, Math.floor(forRows / rowMm(layout, "body")));
}

// Width (in units) Grades Summary needs for its longest possible text: one
// "A:12 " entry per distinct grade a student can hold, which is at most the
// number of grades in the format and at most the number of subjects.
export function gradesSummaryWeight(
  layout: PrintLayout,
  gradeSymbols: string[],
  subjectCount: number,
): number {
  const minimum =
    SUMMARY_COLUMNS.find((column) => column.key === "grades")?.weight ?? 4;
  const symbols = [...gradeSymbols].sort((a, b) => b.length - a.length);
  const entries = symbols.slice(
    0,
    Math.max(1, Math.min(subjectCount, symbols.length)),
  );
  // "<symbol>:<count up to 2 digits>" plus a space between entries.
  const characters =
    entries.reduce((total, symbol) => total + symbol.length + 3, 0) + 2;
  const textMm =
    (characters *
      APPROX_CHAR_WIDTH_EM *
      fontPx(layout, "gradeSummary") *
      25.4) /
    96;
  return Math.max(
    minimum,
    Math.ceil(((textMm + cellPaddingMm(layout)) / columnUnitMm(layout)) * 4) /
      4,
  );
}

export type SummaryColumnPlan = PrintColumn<SummaryColumnKey>;

// Width (in units) a header label needs so its longest word fits on a line.
export function labelWordWeight(layout: PrintLayout, label: string): number {
  const charMm =
    (APPROX_BOLD_CHAR_WIDTH_EM * fontPx(layout, "header") * 25.4) / 96;
  const longestWord = Math.max(...label.split(" ").map((word) => word.length));
  return (
    Math.ceil(
      ((longestWord * charMm + cellPaddingMm(layout)) / columnUnitMm(layout)) *
        4,
    ) / 4
  );
}

// The summary columns, each widened to fit its label's longest word, and
// Grades Summary to fit the longest summary the grading format allows.
export function planSummaryColumns(
  layout: PrintLayout,
  gradeSymbols: string[],
  subjectCount: number,
): SummaryColumnPlan[] {
  return SUMMARY_COLUMNS.map((column) => {
    const weight =
      column.key === "grades"
        ? gradesSummaryWeight(layout, gradeSymbols, subjectCount)
        : scaledWeight(layout, column.weight);
    return {
      ...column,
      weight: Math.max(weight, labelWordWeight(layout, column.label)),
    };
  });
}

// Width (in units) each assessment-unit column needs for its label, in the
// order given. At least UNIT_COLUMN_WEIGHT; rounded up to quarter units.
export function unitColumnWeights(
  layout: PrintLayout,
  unitLabels: string[],
): number[] {
  const charMm =
    (APPROX_BOLD_CHAR_WIDTH_EM * fontPx(layout, "header") * 25.4) / 96;
  const minimum = valueColumnMinWeight(layout);
  return unitLabels.map((label) => {
    const needed =
      (label.length * charMm + cellPaddingMm(layout)) / columnUnitMm(layout);
    return Math.max(minimum, Math.ceil(needed * 4) / 4);
  });
}

// Minimum width (in units) of any column inside a subject: enough for the
// widest of SUBJECT_CELL_VALUES plus padding, and for a group border on one
// side (half of it sits inside the cell). Never below UNIT_COLUMN_WEIGHT.
export function valueColumnMinWeight(layout: PrintLayout): number {
  const borderMm = ((GROUP_BORDER_PX / 2) * 25.4) / 96;
  const widestMm = Math.max(
    ...SUBJECT_CELL_VALUES.map(
      ({ text, sizePx, bold }) =>
        (text.length *
          (bold ? APPROX_BOLD_CHAR_WIDTH_EM : APPROX_CHAR_WIDTH_EM) *
          sizePx *
          layout.scale *
          25.4) /
        96,
    ),
  );
  const needed =
    (widestMm + cellPaddingMm(layout) + borderMm) / columnUnitMm(layout);
  return Math.max(UNIT_COLUMN_WEIGHT, Math.ceil(needed * 4) / 4);
}

// The per-subject static columns (TOTAL, GRADE), each at least the value
// minimum.
export function subjectStaticColumns(
  layout: PrintLayout,
): PrintColumn<SubjectStaticColumnKey>[] {
  const minimum = valueColumnMinWeight(layout);
  return SUBJECT_STATIC_COLUMNS.map((column) => ({
    ...column,
    weight: Math.max(column.weight, minimum),
  }));
}

// One printed page (before rows are split into sheets): how many subjects it
// holds and which summary columns.
export interface PagePlan {
  subjectCount: number;
  summaryColumns: SummaryColumnPlan[];
}

export interface PrintPlan {
  pages: PagePlan[];
  // True when a single subject is wider than a page can hold; the printout
  // then warns instead of silently cutting columns.
  overflows: boolean;
}

// Subjects per page for a given room taken by the summary on the last page.
//   - Page 1 also carries FIRST_PAGE_COLUMNS; every page carries
//     EVERY_PAGE_COLUMNS; the last page carries `summaryWeight`.
//   - Uses the fewest pages that fit, and fills each page to capacity in
//     order: page 1 takes as many subjects as it holds, then page 2, and so
//     on; the last page takes what remains (e.g. 8/8/1).
//   - If no subject is left for the last page (or the summary cannot sit
//     beside any), the last page holds the summary alone (0 subjects).
//   - Because the page count is the smallest that fits, no page before the
//     last is ever left empty.
function fillSubjects(
  layout: PrintLayout,
  subjectCount: number,
  subjectWidth: number,
  summaryWeight: number,
  maxPerPage: number,
): number[] | null {
  const everyPage = sumWeights(everyPageColumns(layout));
  const firstPage = sumWeights(firstPageColumns(layout));

  function pageCapacities(n: number): number[] {
    return Array.from({ length: n }, (_, i) => {
      let room = layout.columnCapacity - everyPage;
      if (i === 0) room -= firstPage;
      if (i === n - 1) room -= summaryWeight;
      return room < 0
        ? -1
        : Math.min(maxPerPage, Math.floor(room / subjectWidth + 1e-9));
    });
  }

  for (let pages = 1; pages <= subjectCount + 1; pages++) {
    const caps = pageCapacities(pages);
    if (caps.some((cap) => cap < 0)) continue; // the fixed columns alone don't fit
    const fits = caps.reduce((a, b) => a + b, 0) >= subjectCount;
    // Every page except a summary-only last page must hold a subject.
    const noEmptyMiddle = caps.slice(0, -1).every((cap) => cap > 0);
    if (!fits || !noEmptyMiddle) continue;

    // Fill each page to capacity in order; the last page takes the rest.
    let left = subjectCount;
    return caps.map((cap) => {
      const onPage = Math.min(cap, left);
      left -= onPage;
      return onPage;
    });
  }
  return null;
}

// The whole page plan: subjects per page and where the summary columns go.
//   - Normally the summary columns share the last subject page.
//   - If they are too wide to fit beside FULL NAME on one page, they are
//     split, in order, across pages of their own at the end.
//   - At least one subject per page even if one subject is wider than a
//     page (then `overflows` is true).
//   - `maxPerPage` caps the subjects on any page (a density chosen below
//     what the page could hold; see resolvePrintDensity).
export function planPages(
  layout: PrintLayout,
  subjectCount: number,
  unitWeights: number[],
  summaryColumns: SummaryColumnPlan[],
  maxPerPage: number = Number.POSITIVE_INFINITY,
): PrintPlan {
  const subjectWidth =
    sumWeights(unitWeights.map((weight) => ({ weight }))) +
    sumWeights(subjectStaticColumns(layout));
  const summaryRoom =
    layout.columnCapacity - sumWeights(everyPageColumns(layout));
  const summaryWeight = sumWeights(summaryColumns);

  // Summary columns grouped into pages of their own, used when they cannot
  // share a page.
  function summaryGroups(): SummaryColumnPlan[][] {
    const groups: SummaryColumnPlan[][] = [[]];
    let used = 0;
    for (const column of summaryColumns) {
      if (
        used + column.weight > summaryRoom &&
        groups[groups.length - 1].length > 0
      ) {
        groups.push([]);
        used = 0;
      }
      groups[groups.length - 1].push(column);
      used += column.weight;
    }
    return groups;
  }

  if (summaryWeight <= summaryRoom) {
    const counts = fillSubjects(
      layout,
      subjectCount,
      subjectWidth,
      summaryWeight,
      maxPerPage,
    );
    if (counts) {
      return {
        pages: counts.map((subjectCountOnPage, i) => ({
          subjectCount: subjectCountOnPage,
          summaryColumns: i === counts.length - 1 ? summaryColumns : [],
        })),
        overflows: false,
      };
    }
  } else {
    const counts = fillSubjects(
      layout,
      subjectCount,
      subjectWidth,
      0,
      maxPerPage,
    );
    if (counts) {
      return {
        pages: [
          ...counts.map((n) => ({ subjectCount: n, summaryColumns: [] })),
          ...summaryGroups().map((group) => ({
            subjectCount: 0,
            summaryColumns: group,
          })),
        ],
        overflows: false,
      };
    }
  }

  // Even one subject per page is too wide: one subject per page, then the
  // summary on pages of its own.
  return {
    pages: [
      ...Array.from({ length: subjectCount }, () => ({
        subjectCount: 1,
        summaryColumns: [],
      })),
      ...summaryGroups().map((group) => ({
        subjectCount: 0,
        summaryColumns: group,
      })),
    ],
    overflows: true,
  };
}

// Whether a subject name fits its header in two lines; otherwise the
// subject's abbreviation is printed.
export function subjectHeaderFits(
  layout: PrintLayout,
  name: string,
  unitWeights: number[],
): boolean {
  const widthMm =
    (unitWeights.reduce((a, b) => a + b, 0) +
      sumWeights(subjectStaticColumns(layout))) *
      columnUnitMm(layout) -
    CELL_PADDING_MM;
  const charMm = (APPROX_CHAR_WIDTH_EM * fontPx(layout, "header") * 25.4) / 96;
  const perLine = Math.floor(widthMm / charMm);
  // Two lines, with room lost to word wrapping.
  return name.length <= perLine * 2 - Math.ceil(perLine / 3);
}

// Lines a sentence takes in a box of the given width, at the body text size.
export function estimateTextLines(text: string, widthMm: number): number {
  const charMm = (APPROX_CHAR_WIDTH_EM * PRINT_FONT_PX.body * 25.4) / 96;
  const perLine = Math.max(1, Math.floor(widthMm / charMm));
  return Math.max(1, Math.ceil((text.length * 1.1) / perLine));
}

// Height of a reference-page table row holding `lines` lines of text.
export function referenceRowMm(lines: number): number {
  const r = PRINT_REFERENCE_MM;
  return lines * r.textLine + r.cellPadding + r.rowBorder;
}

// Height of the grading table: the grade letters, then one row of two-line
// cells (range, then remark).
export function gradingTableMm(): number {
  return PRINT_REFERENCE_MM.headerRow + referenceRowMm(2);
}

// Width of the text area of the details table's content column, in mm.
export function detailsTextWidthMm(layout: PrintLayout): number {
  const r = PRINT_REFERENCE_MM;
  return usableWidthMm(layout) - r.labelColumn - r.cellPaddingX;
}

// Height of the details table: one row per item, each as tall as its text.
// `items` holds each row's lines of text (a sentence per line, wrapping as
// needed).
export function detailsTableMm(layout: PrintLayout, items: string[][]): number {
  const width = detailsTextWidthMm(layout);
  return items.reduce(
    (total, lines) =>
      total +
      referenceRowMm(
        lines.reduce((n, line) => n + estimateTextLines(line, width), 0),
      ),
    0,
  );
}

// Height of one subject-teacher row: as many lines as the subject's name or
// its teachers (with IDs) need, at most maxTeacherLines.
export function teacherRowMm(
  layout: PrintLayout,
  subjectName: string,
  teachersText: string,
): number {
  const r = PRINT_REFERENCE_MM;
  const columns = layout.referenceListColumns;
  const tableWidth =
    (usableWidthMm(layout) - r.tableColumnGap * (columns - 1)) / columns;
  const subjectLines = estimateTextLines(
    subjectName,
    tableWidth * r.subjectShare - r.cellPaddingX,
  );
  const teacherLines = estimateTextLines(
    teachersText,
    tableWidth * (1 - r.subjectShare) - r.cellPaddingX,
  );
  return referenceRowMm(
    Math.min(r.maxTeacherLines, Math.max(subjectLines, teacherLines)),
  );
}

// Room for subject-teacher rows in each table column, in mm: on the first
// reference sheet below the grading and details tables (`topMm`), on a
// continuation sheet below the title alone.
export function teacherTableRoomMm(layout: PrintLayout, topMm: number): number {
  const r = PRINT_REFERENCE_MM;
  return (
    usableHeightMm(layout) -
    PRINT_ROW_MM.title -
    topMm -
    r.sectionHeading -
    r.headerRow -
    PRINT_SAFETY_MM
  );
}

// Splits `count` items into `columns` contiguous groups as evenly as
// possible, earlier groups taking any extra (19 into 2 → 10 and 9). Returns
// each group's item indices, offset by `first`.
function splitEvenly(
  first: number,
  count: number,
  columns: number,
): number[][] {
  const base = Math.floor(count / columns);
  const extra = count % columns;
  const groups: number[][] = [];
  let next = first;
  for (let column = 0; column < columns; column++) {
    const size = base + (column < extra ? 1 : 0);
    groups.push(Array.from({ length: size }, (_, i) => next + i));
    next += size;
  }
  return groups;
}

// Splits subject-teacher rows (by their heights, in order) into sheets of
// side-by-side tables with the subjects shared evenly between the tables:
// each sheet takes the most rows whose even split fits every table within
// the room (at least one row), the first tables taking any extra; the rest
// continue on the next sheet the same way. Returns, for each sheet, each
// table's row indices (a table can be empty when there are fewer rows than
// tables).
export function paginateTeacherRows(
  layout: PrintLayout,
  rowHeightsMm: number[],
  firstRoomMm: number,
  nextRoomMm: number,
): number[][][] {
  const columns = layout.referenceListColumns;
  const fits = (groups: number[][], room: number) =>
    groups.every(
      (group) =>
        group.reduce((total, i) => total + rowHeightsMm[i], 0) <= room + 1e-9,
    );

  const sheets: number[][][] = [];
  let start = 0;
  let room = firstRoomMm;
  while (start < rowHeightsMm.length) {
    // Every count is tried, since a larger count can rebalance into a fit.
    let best = 1;
    for (let count = 2; start + count <= rowHeightsMm.length; count++) {
      if (fits(splitEvenly(start, count, columns), room)) best = count;
    }
    sheets.push(splitEvenly(start, best, columns));
    start += best;
    room = nextRoomMm;
  }
  if (sheets.length === 0) sheets.push(splitEvenly(0, 0, columns));
  return sheets;
}

// Column widths for one page, in mm, from their weights. Whatever width is
// left after every column is sized goes to FULL NAME, so the table spans the
// full usable width (less the outer-border allowance) on every page.
// `nameIndex` is FULL NAME's position in `weights`.
export function columnWidthsMm(
  layout: PrintLayout,
  weights: number[],
  nameIndex: number,
): number[] {
  const unitMm = columnUnitMm(layout);
  const widths = weights.map((weight) => weight * unitMm);
  const target = usableWidthMm(layout) - TABLE_BORDER_ALLOWANCE_MM;
  const left = target - widths.reduce((a, b) => a + b, 0);
  if (left > 0) widths[nameIndex] += left;
  return widths;
}

// ── Density ──────────────────────────────────────────────────────────────────

// Subjects that fit on a full score page (any page but the last, which also
// carries the summary) for the given units at the layout's density.
export function subjectsPerFullPage(
  layout: PrintLayout,
  unitLabels: string[],
): number {
  const room =
    layout.columnCapacity -
    sumWeights(everyPageColumns(layout)) -
    sumWeights(firstPageColumns(layout));
  const subjectWidth =
    unitColumnWeights(layout, unitLabels).reduce((a, b) => a + b, 0) +
    sumWeights(subjectStaticColumns(layout));
  return Math.max(0, Math.floor(room / subjectWidth + 1e-9));
}

export interface DensityOption {
  subjectsPerPage: number;
  // The largest scale at which that many subjects fit on a full page.
  scale: number;
  isDefault: boolean;
}

// The subjects-per-page values the printout can offer for an arm on a paper,
// with the largest scale achieving each:
//   - The default is what fits at scale 1 (the code-defined layout), capped
//     at the arm's number of subjects.
//   - Above the default: values reachable with a smaller scale, down to
//     PRINT_DENSITY.minScale (text no smaller than that allows).
//   - Below the default: the page holds fewer subjects with larger text, up
//     to PRINT_DENSITY.maxScale.
//   - At most PRINT_DENSITY.stepsAboveDefault/stepsBelowDefault values either
//     side, never above the arm's number of subjects, never below 1.
// Depends on the arm's own units (count and labels), so it changes when the
// arm's assessment format changes.
export function densityOptions(
  layoutKey: PrintLayoutKey,
  unitLabels: string[],
  subjectCount: number,
): DensityOption[] {
  const base = PRINT_LAYOUTS[layoutKey];
  const {
    minScale,
    maxScale,
    scaleStep,
    stepsBelowDefault,
    stepsAboveDefault,
  } = PRINT_DENSITY;
  const most = Math.max(1, subjectCount);
  const defaultCount = Math.max(
    1,
    Math.min(most, subjectsPerFullPage(base, unitLabels)),
  );

  // Scales from the largest down, in whole steps (rounded to avoid drift).
  const scales: number[] = [];
  for (let step = 0; maxScale - step * scaleStep >= minScale - 1e-9; step++) {
    scales.push(Math.round((maxScale - step * scaleStep) * 1000) / 1000);
  }

  const options: DensityOption[] = [];
  const low = Math.max(1, defaultCount - stepsBelowDefault);
  const high = Math.min(most, defaultCount + stepsAboveDefault);
  for (let count = low; count <= high; count++) {
    if (count === defaultCount) {
      options.push({ subjectsPerPage: count, scale: 1, isDefault: true });
      continue;
    }
    // The largest scale (from maxScale down) at which `count` subjects fit.
    // Below the default every scale up to maxScale fits, so that is chosen.
    const scale = scales.find(
      (candidate) =>
        subjectsPerFullPage(withDensity(base, candidate), unitLabels) >= count,
    );
    if (scale !== undefined) {
      options.push({ subjectsPerPage: count, scale, isDefault: false });
    }
  }
  return options;
}

// The layout and per-page cap to print with, for a chosen subjects-per-page
// value (null = the code-defined default). An unavailable value falls back
// to the nearest available one.
export function resolvePrintDensity(
  layoutKey: PrintLayoutKey,
  unitLabels: string[],
  subjectCount: number,
  subjectsPerPage: number | null,
): { layout: PrintLayout; maxPerPage: number; option: DensityOption | null } {
  const base = PRINT_LAYOUTS[layoutKey];
  const options = densityOptions(layoutKey, unitLabels, subjectCount);
  if (subjectsPerPage === null || options.length === 0) {
    return { layout: base, maxPerPage: Number.POSITIVE_INFINITY, option: null };
  }
  const option = options.reduce((best, candidate) =>
    Math.abs(candidate.subjectsPerPage - subjectsPerPage) <
    Math.abs(best.subjectsPerPage - subjectsPerPage)
      ? candidate
      : best,
  );
  return {
    layout: withDensity(base, option.scale),
    maxPerPage: option.isDefault
      ? Number.POSITIVE_INFINITY
      : option.subjectsPerPage,
    option,
  };
}

// What a density setting produces, for the Print settings readout: subjects
// on a full page, the score text size and the total pages (score pages plus
// the reference page, as numbered in the titles).
export function describePrintDensity(
  layoutKey: PrintLayoutKey,
  unitLabels: string[],
  subjectCount: number,
  gradeSymbols: string[],
  subjectsPerPage: number | null,
): { subjectsPerPage: number; textPx: number; pages: number } {
  const { layout, maxPerPage } = resolvePrintDensity(
    layoutKey,
    unitLabels,
    subjectCount,
    subjectsPerPage,
  );
  const plan = planPages(
    layout,
    subjectCount,
    unitColumnWeights(layout, unitLabels),
    planSummaryColumns(layout, gradeSymbols, subjectCount),
    maxPerPage,
  );
  return {
    subjectsPerPage: Math.max(
      0,
      ...plan.pages.map((page) => page.subjectCount),
    ),
    textPx: Math.round(fontPx(layout, "body") * 10) / 10,
    pages: plan.pages.length + 1,
  };
}
