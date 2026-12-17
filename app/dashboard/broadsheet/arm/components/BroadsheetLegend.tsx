// ─────────────────────────────────────────────────────────────────────────────
// BroadsheetLegend.tsx
//
// The key to the abbreviations used in the broadsheet's cells, shared by the
// on-screen broadsheet and the printed reference page. Both show it in the
// same place (after the class teachers, before the subject teachers), under a
// "Key" heading, with the abbreviations in the same colours as the cells:
//
//   N/A   blue, as in ExemptCell
//   ABS   amber
//
// `entries` picks which abbreviations to explain (both by default).
// `showLabel` adds a leading "Key:" label for places without a heading.
// ─────────────────────────────────────────────────────────────────────────────

export type LegendKey = "na" | "abs";

export const LEGEND_ENTRIES: {
  key: LegendKey;
  abbreviation: string;
  meaning: string;
  // The colour the abbreviation is printed in, matching the cells.
  colourClass: string;
}[] = [
  {
    key: "na",
    abbreviation: "N/A",
    meaning: "Subjects the student is not offering.",
    colourClass: "text-blue-600",
  },
  {
    key: "abs",
    abbreviation: "ABS",
    meaning:
      "Subjects offered by the student but for which they did not sit the assessment.",
    colourClass: "text-amber-700",
  },
];

export default function BroadsheetLegend({
  entries = ["na", "abs"],
  showLabel = false,
  className = "",
}: {
  entries?: LegendKey[];
  showLabel?: boolean;
  className?: string;
}) {
  const shown = LEGEND_ENTRIES.filter((entry) => entries.includes(entry.key));
  if (shown.length === 0) return null;

  return (
    <div className={className}>
      {showLabel && <span className="font-semibold text-slate-500">Key: </span>}
      <dl aria-label="Key to abbreviations" className="flex flex-col gap-1">
        {shown.map((entry) => (
          <div key={entry.key} className="flex items-baseline gap-2">
            <dt className={`w-8 shrink-0 font-semibold ${entry.colourClass}`}>
              {entry.abbreviation}
            </dt>
            <dd className="text-slate-600">{entry.meaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
