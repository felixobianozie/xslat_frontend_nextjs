// ─────────────────────────────────────────────────────────────────────────────
// passrule.ts
//
// The pass rule in plain sentences, shared by the on-screen grading reference
// (BroadsheetGradingReference) and the printed broadsheet's reference page,
// so both always say the same thing.
//
// `base_value` arrives as a string (a DecimalField), so it is parsed before
// use. For percentage rules it is a fraction in [0, 1], shown as a whole
// percentage.
// ─────────────────────────────────────────────────────────────────────────────

function asPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

// The overall criterion, e.g. "Overall total must be at least 50% of the
// total obtainable." or "Student must pass at least 5 subjects."
export function describePassRuleCriterion(rule: ArmPassRule): string {
  const base = parseFloat(rule.base_value);
  if (rule.type === "score") {
    return rule.decide_by === "percentage"
      ? `Overall total must be at least ${asPercent(base)} of the total obtainable.`
      : `Overall total must be at least ${base}.`;
  }
  // type === "count": the student passes a number or a share of subjects.
  return rule.decide_by === "percentage"
    ? `Student must pass at least ${asPercent(base)} of their subjects.`
    : `Student must pass at least ${base} subjects.`;
}

// One sentence per subject prerequisite, e.g. "Mathematics must reach at
// least 40% of its total obtainable."
export function describePassRuleSubject(
  rule: ArmPassRule,
  subject: ArmPassRuleSubject,
): string {
  const value = parseFloat(subject.base_value);
  return rule.decide_by === "percentage"
    ? `${subject.subject_definition.name} must reach at least ${asPercent(value)} of its total obtainable.`
    : `${subject.subject_definition.name} must reach at least ${value}.`;
}
