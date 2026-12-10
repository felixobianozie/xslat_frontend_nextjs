/**
 * A whole number with its English ordinal suffix, as class positions are
 * written: 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th", 11 → "11th",
 * 12 → "12th", 13 → "13th", 21 → "21st", 101 → "101st".
 */
export function ordinal(n: number): string {
  const suffixes = ["th", "st", "nd", "rd"];
  const lastTwoDigits = n % 100;
  return (
    n +
    (suffixes[(lastTwoDigits - 20) % 10] ||
      suffixes[lastTwoDigits] ||
      suffixes[0])
  );
}
