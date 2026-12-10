// ─────────────────────────────────────────
// app/dashboard/fees/components/Feesstatuspill.tsx
//
// The small coloured label that says where a student stands on fees.
// `size="compact"` trims its padding and the gap before its text, for rows
// with little room (the Class Members mobile cards); the text size and
// colours stay the same.
// ─────────────────────────────────────────

import type { FeeStatus } from "../fees";

export const STATUS_LABELS: Record<FeeStatus, string> = {
  cleared: "Cleared",
  partial: "Part-paid",
  owing: "Owing",
};

const STATUS_CLASSES: Record<FeeStatus, string> = {
  cleared: "border-emerald-100 bg-emerald-50 text-emerald-700",
  partial: "border-amber-100 bg-amber-50 text-amber-700",
  owing: "border-rose-100 bg-rose-50 text-rose-700",
};

const SIZE_CLASSES = {
  default: "gap-1.5 px-2 py-0.5",
  compact: "gap-1 px-1 py-px",
} as const;

export default function FeesStatusPill({
  status,
  size = "default",
}: {
  status: FeeStatus;
  size?: keyof typeof SIZE_CLASSES;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border text-[10px] font-semibold ${SIZE_CLASSES[size]} ${STATUS_CLASSES[status]}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full bg-current"
        aria-hidden="true"
      />
      {STATUS_LABELS[status]}
    </span>
  );
}
