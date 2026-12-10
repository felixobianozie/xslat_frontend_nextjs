// ─────────────────────────────────────────────────────────────────────────────
// ExemptCell.tsx
//
// A broadsheet cell of a subject the student is exempted from: "N/A" in blue,
// at the same size and weight as the scores around it, so it is never
// mistaken for a blank score ("—"), an absence ("ABS", amber) or a grade.
// Screen readers and the hover title say "Not applicable: exempted". Used by
// the on-screen cognitive table and the printout.
// ─────────────────────────────────────────────────────────────────────────────

export default function ExemptCell() {
  return (
    <span className="text-blue-600" title="Not applicable: exempted">
      <span aria-hidden="true">N/A</span>
      <span className="sr-only">Not applicable: exempted</span>
    </span>
  );
}
