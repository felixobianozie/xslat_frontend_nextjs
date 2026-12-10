// ─────────────────────────────────────────────────────────────────────────────
// broadsheetsort.ts
//
// How the broadsheet's students can be ordered, shared by the three tables
// and the printout so they always agree.
//
//   default         The roster's own order (males, then females, then others,
//                   then by name). Nothing is re-ordered.
//   position_asc    Class position ascending: 1st at the top.
//   position_desc   Class position descending: the last position at the top.
//   total_desc      Highest overall total first.
//   total_asc       Lowest overall total first.
//   gender_male     Males, then females, then others.
//   gender_female   Females, then males, then others.
//
// "Overall total" is the total shown in the open table: the academic overall
// total on the cognitive table and the printout, and the behaviour or skill
// total on the affective and psychomotor tables. Each table passes its own.
//
// "Position" is the class position the backend ranks by average. Only the
// cognitive (academic) table and the printout have positions, so only they
// pass them in; the menu offers the position options on the academic table
// alone. A table without positions (behaviour, skills) keeps the roster order
// for a position sort, so switching tables never loses the chosen sort.
//
// A tie, such as two students sharing a position, on the same total or of the
// same gender, keeps the roster order, so the result is the same on every
// render. A student with no position or total yet is always placed last,
// whichever way the list is sorted.
// ─────────────────────────────────────────────────────────────────────────────

export type BroadsheetSort =
  | "default"
  | "position_asc"
  | "position_desc"
  | "total_desc"
  | "total_asc"
  | "gender_male"
  | "gender_female";

export const DEFAULT_BROADSHEET_SORT: BroadsheetSort = "default";

export const BROADSHEET_SORT_OPTIONS: {
  value: BroadsheetSort;
  label: string;
}[] = [
  { value: "default", label: "Default order" },
  { value: "position_asc", label: "Position: ascending" },
  { value: "position_desc", label: "Position: descending" },
  { value: "total_desc", label: "Overall total: high to low" },
  { value: "total_asc", label: "Overall total: low to high" },
  { value: "gender_male", label: "Gender: males first" },
  { value: "gender_female", label: "Gender: females first" },
];

// Whether a sort orders students by class position.
export function isPositionSort(sort: BroadsheetSort): boolean {
  return sort === "position_asc" || sort === "position_desc";
}

// The sort a table actually shows: a table without positions shows the
// roster order for a position sort.
export function sortForTable(
  sort: BroadsheetSort,
  tableHasPositions: boolean,
): BroadsheetSort {
  return !tableHasPositions && isPositionSort(sort) ? "default" : sort;
}

// The menu options for a table: the position options only where the table
// has positions.
export function sortOptionsForTable(tableHasPositions: boolean) {
  return BROADSHEET_SORT_OPTIONS.filter(
    (option) => tableHasPositions || !isPositionSort(option.value),
  );
}

// `positions` is passed only by the tables that have them (see above).
export function sortStudents<T extends { id: string; gender?: string }>(
  students: T[],
  sort: BroadsheetSort,
  totals: Record<string, number | undefined>,
  positions?: Record<string, number | undefined>,
): T[] {
  if (sort === "default") return students;
  if (isPositionSort(sort) && !positions) return students;

  // Where each student sits in the roster, to settle ties.
  const rosterPosition = new Map(students.map((s, index) => [s.id, index]));
  const byRoster = (a: T, b: T) =>
    (rosterPosition.get(a.id) ?? 0) - (rosterPosition.get(b.id) ?? 0);

  // Orders by a number per student; students without one go last.
  function byValue(
    values: Record<string, number | undefined>,
    direction: 1 | -1,
  ): T[] {
    return [...students].sort((a, b) => {
      const valueA = values[a.id];
      const valueB = values[b.id];
      if (valueA === undefined && valueB === undefined) return byRoster(a, b);
      if (valueA === undefined) return 1;
      if (valueB === undefined) return -1;
      return (valueA - valueB) * direction || byRoster(a, b);
    });
  }

  if (sort === "position_asc") return byValue(positions!, 1);
  if (sort === "position_desc") return byValue(positions!, -1);
  if (sort === "total_desc") return byValue(totals, -1);
  if (sort === "total_asc") return byValue(totals, 1);

  const rank: Record<string, number> =
    sort === "gender_male" ? { M: 0, F: 1, O: 2 } : { F: 0, M: 1, O: 2 };
  const rankOf = (student: T) => rank[student.gender ?? ""] ?? 3;
  return [...students].sort((a, b) => rankOf(a) - rankOf(b) || byRoster(a, b));
}
