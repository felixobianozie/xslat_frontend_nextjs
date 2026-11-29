/**
 * How a term's name is written across the app.
 *
 *   termDisplayName  The term's name with "Term" added when the name does not
 *                    already contain the word ("First" → "First Term"). The
 *                    added word follows the name's own case: "FIRST" → "FIRST
 *                    TERM", "first" → "first term", anything else → "Term".
 *                    A name starting with a number always gets "Term"
 *                    ("3rd" → "3rd Term").
 *                    A name that already has the word ("First Term",
 *                    "FIRST TERM") is shown as it is. Only the whole word
 *                    counts, so "Midterm" still gets "Term".
 *
 * Only the term is handled here. Each screen decides whether to show the
 * session beside it and how to join them; where both appear, the term comes
 * first and the session after it ("First Term · 2026/2027").
 */

export function termDisplayName(name: string): string {
  const trimmed = name.trim();
  if (/\bterm\b/i.test(trimmed)) return trimmed;

  const hasLetters = /[a-z]/i.test(trimmed);
  const suffix =
    !hasLetters || /^\d/.test(trimmed)
      ? "Term"
      : trimmed === trimmed.toUpperCase()
        ? "TERM"
        : trimmed === trimmed.toLowerCase()
          ? "term"
          : "Term";

  return trimmed ? `${trimmed} ${suffix}` : suffix;
}
