// ─────────────────────────────────────────
// app/dashboard/fees/components/Loadstate.tsx
//
// What a fees page shows while its data loads or when it cannot be loaded. A
// refusal (403) gets a plain explanation instead of the raw message.
// ─────────────────────────────────────────

import type { FeesError } from "../hooks/Usefees";

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-16 animate-pulse rounded-2xl border border-slate-100 bg-white"
        />
      ))}
    </div>
  );
}

export function LoadError({
  error,
  onRetry,
}: {
  error: FeesError | null;
  onRetry?: () => void;
}) {
  const refused = error?.status === 403;
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-4 text-sm text-rose-800"
    >
      <p className="font-semibold">
        {refused ? "Fees are not available to you" : "This could not be loaded"}
      </p>
      <p className="mt-1 text-xs">
        {refused
          ? "Ask an administrator for a fee permission to see this page."
          : (error?.message ?? "Please try again.")}
      </p>
      {!refused && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-full border border-rose-200 bg-white px-4 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          Try again
        </button>
      )}
    </div>
  );
}
