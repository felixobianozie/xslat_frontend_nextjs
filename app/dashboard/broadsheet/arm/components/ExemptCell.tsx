// ─────────────────────────────────────────────────────────────────────────────
// ExemptCell.tsx
//
// A broadsheet cell of a subject the student is exempted from: "EX" in
// green, at the same size and weight as the scores around it, so it is never
// mistaken for a blank score ("—"). Screen readers and the hover title say
// "Exempted". Used by the on-screen cognitive table and the printout.
// ─────────────────────────────────────────────────────────────────────────────

export default function ExemptCell() {
  return (
    <span className="text-emerald-600" title="Exempted">
      <span aria-hidden="true">EX</span>
      <span className="sr-only">Exempted</span>
    </span>
  );
}
