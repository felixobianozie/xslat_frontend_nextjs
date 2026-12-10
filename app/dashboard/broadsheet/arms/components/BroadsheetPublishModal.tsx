"use client";

// ─────────────────────────────────────────────────────────────────────────────
// BroadsheetPublishModal.tsx
//
// Confirmation dialog for publishing a term's results
// (POST term/detail/publish/). Publishing cannot be undone, so the dialog
// shows the publisher everything that decides the outcome before they
// confirm:
//   - how many class arms are approved, pending, revoked or not submitted;
//   - the school's publishing rule (every arm must be approved, or approved
//     arms can be published on their own), and which arms are not approved;
//   - what publishing changes for students, guardians and teachers.
//
// The Publish button stays disabled until publishing can succeed under the
// school's rule and the publisher ticks "I understand this cannot be
// undone". The backend still checks every rule and its message is shown
// in the dialog if it refuses.
//
// On success the term's status, the arms list and the term data on the
// Configurations page are fetched again, so every screen shows the term
// as published.
//
// Same chrome as BroadsheetAdminActionModal: portal, scroll lock, Escape to
// close, and no closing while the request is in flight.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Globe, X } from "lucide-react";
import { toast } from "react-toastify";
import { useClientAuthFetch } from "@/lib/Useclientauthfetch";
import ButtonLoader from "../../../components/Buttonloader";
import type { ApiEnvelope, ResultsPublishingRules } from "../page";

const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "";

// One class arm as the dialog lists it.
export interface PublishModalArm {
  id: string;
  label: string;
  status: ClassArm["broadsheet"] | undefined;
}

interface BroadsheetPublishModalProps {
  termId: string;
  // e.g. "First Term · 2026/2027"
  termLabel: string;
  arms: PublishModalArm[];
  // The arms list is still loading, or failed to load.
  isLoadingArms: boolean;
  armsLoadFailed: boolean;
  rules: ResultsPublishingRules;
  onClose: () => void;
}

// How an arm that is not approved is described in the list. A missing
// status means the same as "none": the class teacher has not submitted.
function notApprovedLabel(status: PublishModalArm["status"]): string {
  if (status === "pending") return "Pending approval";
  if (status === "revoked") return "Revoked";
  return "Not submitted";
}

// Why publishing cannot succeed right now, or null when it can.
function findBlockReason(
  approvedCount: number,
  totalCount: number,
  requireAllApproved: boolean,
): string | null {
  if (totalCount === 0) {
    return "This term has no class arms, so there are no results to publish.";
  }
  if (requireAllApproved && approvedCount < totalCount) {
    return (
      `Your school requires every class arm to be approved before results ` +
      `are published. ${approvedCount} of ${totalCount} are approved.`
    );
  }
  if (approvedCount === 0) {
    return "No class arm has been approved yet. Approve at least one first.";
  }
  return null;
}

export default function BroadsheetPublishModal({
  termId,
  termLabel,
  arms,
  isLoadingArms,
  armsLoadFailed,
  rules,
  onClose,
}: BroadsheetPublishModalProps) {
  const { clientAuthFetch } = useClientAuthFetch();
  const queryClient = useQueryClient();
  const [confirmed, setConfirmed] = useState(false);
  // Links the disabled Publish button to the sentence that explains why.
  const blockReasonId = useId();
  // True from the moment Publish is clicked until the request ends. A ref,
  // not state, so a close attempt in the same instant as the click (before
  // React re-renders) is already refused.
  const publishingRef = useRef(false);

  const publish = useMutation({
    mutationFn: async () => {
      const { data, error } = await clientAuthFetch<ApiEnvelope<unknown>>(
        "term/detail/publish/",
        { method: "POST", body: { id: termId, school_id: SCHOOL_ID } },
      );
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => {
      toast.success(`${termLabel} results published.`);
      // The term's results status (Broadsheets filter bar, Configurations
      // calendar) and each arm's view of its term (arms list, single
      // broadsheet page) all change with publishing.
      queryClient.invalidateQueries({ queryKey: ["broadsheet-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["broadsheet-arms"] });
      queryClient.invalidateQueries({ queryKey: ["broadsheet-arm-detail"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-terms"] });
      onClose();
    },
  });

  function handlePublish() {
    publishingRef.current = true;
    publish.mutate(undefined, {
      onSettled: () => {
        publishingRef.current = false;
      },
    });
  }

  // Closing is refused while the request is in flight, so the publisher
  // always sees how it ended.
  function close() {
    if (!publishingRef.current) onClose();
  }

  // Lock body scroll while open and close on Escape.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !publishingRef.current) onClose();
    }
    document.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  // ── Readiness ──────────────────────────────────────────────────────────────

  const approvedCount = arms.filter((arm) => arm.status === "approved").length;
  const pendingCount = arms.filter((arm) => arm.status === "pending").length;
  const revokedCount = arms.filter((arm) => arm.status === "revoked").length;
  const notSubmittedCount =
    arms.length - approvedCount - pendingCount - revokedCount;
  const notApprovedArms = arms.filter((arm) => arm.status !== "approved");
  const requireAllApproved = rules.require_all_arms_approved_for_publish;

  let blockReason: string | null;
  if (isLoadingArms) {
    blockReason = "Loading the term's class arms…";
  } else if (armsLoadFailed) {
    blockReason =
      "The class arms couldn't be loaded, so readiness can't be checked. " +
      "Close this and reload the page.";
  } else {
    blockReason = findBlockReason(
      approvedCount,
      arms.length,
      requireAllApproved,
    );
  }

  const canPublish = blockReason === null && confirmed && !publish.isPending;

  return createPortal(
    <div
      className="fixed inset-0 z-9999 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-term-results-title"
    >
      {/* Backdrop — click outside the card to close. */}
      <button
        type="button"
        aria-label="Close dialog"
        onClick={close}
        className="cursor-pointer absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
      />

      <div className="relative w-full sm:max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full border border-violet-100 bg-violet-50 flex items-center justify-center shrink-0">
              <Globe size={16} className="text-violet-600" />
            </div>
            <div className="min-w-0">
              <h2
                id="publish-term-results-title"
                className="text-sm font-bold text-slate-800 truncate"
              >
                Publish Term Results
              </h2>
              <p className="text-[11px] text-slate-500 truncate">{termLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={publish.isPending}
            className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body — scrolls when the content is taller than the screen. */}
        <div className="px-5 py-4 overflow-y-auto flex flex-col gap-4">
          {/* Readiness counts */}
          <section aria-labelledby="publish-readiness-title">
            <h3
              id="publish-readiness-title"
              className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold mb-2"
            >
              Class arms this term
            </h3>
            {isLoadingArms ? (
              <div className="h-16 rounded-xl bg-slate-50 border border-slate-100 animate-pulse" />
            ) : (
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <CountTile
                  label="Approved"
                  value={approvedCount}
                  tone="emerald"
                />
                <CountTile label="Pending" value={pendingCount} tone="amber" />
                <CountTile label="Revoked" value={revokedCount} tone="rose" />
                <CountTile
                  label="Not submitted"
                  value={notSubmittedCount}
                  tone="slate"
                />
              </dl>
            )}
          </section>

          {/* The school's publishing rule, and the arms it affects */}
          {!isLoadingArms && !armsLoadFailed && arms.length > 0 && (
            <section className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
              <h3 className="text-xs font-semibold text-slate-700">
                {requireAllApproved
                  ? "Your school publishes every class arm together"
                  : "Your school can publish approved class arms on their own"}
              </h3>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                {requireAllApproved
                  ? "Every class arm must be approved before this term's results can be published."
                  : "Only approved class arms are published now. Each remaining arm's results appear as soon as it is approved, with no need to publish again. Every remaining arm must be approved or removed before the term can be closed."}
              </p>

              {notApprovedArms.length > 0 ? (
                <>
                  <p className="text-[11px] font-semibold text-slate-700 mt-3 mb-1.5">
                    {requireAllApproved
                      ? `Not approved yet (${notApprovedArms.length})`
                      : `Not published now (${notApprovedArms.length})`}
                  </p>
                  <ul className="max-h-36 overflow-y-auto flex flex-col divide-y divide-slate-100 rounded-lg border border-slate-100 bg-white">
                    {notApprovedArms.map((arm) => (
                      <li
                        key={arm.id}
                        className="flex items-center justify-between gap-3 px-3 py-1.5 text-[11px]"
                      >
                        <span className="text-slate-700 truncate">
                          {arm.label}
                        </span>
                        <span className="text-slate-500 shrink-0">
                          {notApprovedLabel(arm.status)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-700">
                  <CheckCircle2 size={12} className="shrink-0" />
                  Every class arm is approved.
                </p>
              )}
            </section>
          )}

          {/* What publishing changes */}
          <section>
            <h3 className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold mb-2">
              What publishing does
            </h3>
            <ul className="flex flex-col gap-1.5">
              {[
                "Students and guardians can check the results of every approved class arm with a result-checker PIN.",
                "Approved broadsheets become final. They can no longer be revoked.",
                rules.allow_teacher_view_after_publish
                  ? "Class and subject teachers can still view these results, as your school allows."
                  : "Class and subject teachers can no longer view these results. Staff with permission to view results are not affected.",
              ].map((point) => (
                <li
                  key={point}
                  className="text-xs text-slate-600 flex items-start gap-2"
                >
                  <span className="w-1 h-1 bg-violet-500 rounded-full mt-1.5 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Irreversibility warning and acknowledgement */}
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                size={16}
                className="text-amber-600 mt-0.5 shrink-0"
              />
              <div>
                <h3 className="text-xs font-semibold text-amber-900">
                  This cannot be undone
                </h3>
                <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                  A published term cannot be unpublished, and its approved
                  broadsheets stay final.
                </p>
              </div>
            </div>
            <label className="mt-3 flex items-start gap-2 text-xs text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                disabled={publish.isPending}
                className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600 cursor-pointer"
              />
              <span>I understand that publishing cannot be undone.</span>
            </label>
          </div>

          {/* Why Publish is disabled */}
          {blockReason && (
            <p
              id={blockReasonId}
              className="text-[11px] text-slate-600 rounded-xl border border-slate-200 bg-white px-3 py-2"
            >
              {blockReason}
            </p>
          )}

          {/* The backend's refusal, if any */}
          {publish.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-100 px-3 py-2 text-xs text-rose-700"
            >
              {publish.error.message}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50">
          <button
            type="button"
            onClick={close}
            disabled={publish.isPending}
            className="cursor-pointer px-4 py-2 text-xs border border-slate-200 bg-white text-slate-600 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={!canPublish}
            aria-describedby={blockReason ? blockReasonId : undefined}
            className="cursor-pointer relative flex items-center justify-center gap-1.5 px-4 py-2 text-xs text-white bg-violet-600 hover:bg-violet-700 rounded-xl shadow-sm shadow-violet-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-violet-600"
          >
            {/* The label stays in place while loading so the button keeps
                its width. */}
            <span
              className={`flex items-center gap-1.5 ${
                publish.isPending ? "invisible" : ""
              }`}
            >
              <Globe size={12} />
              Publish Results
            </span>
            {publish.isPending && (
              <span className="absolute inset-0 flex items-center justify-center">
                <ButtonLoader />
              </span>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ── CountTile ────────────────────────────────────────────────────────────────
// One labelled count in the readiness grid.
const TILE_TONES = {
  emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
  amber: "border-amber-100 bg-amber-50 text-amber-700",
  rose: "border-rose-100 bg-rose-50 text-rose-700",
  slate: "border-slate-100 bg-slate-50 text-slate-600",
} as const;

function CountTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: keyof typeof TILE_TONES;
}) {
  return (
    <div className={`rounded-xl border px-3 py-2 ${TILE_TONES[tone]}`}>
      <dt className="text-[10px] uppercase tracking-wide">{label}</dt>
      <dd className="text-base font-bold">{value}</dd>
    </div>
  );
}
