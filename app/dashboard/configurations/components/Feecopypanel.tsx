"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Feecopypanel.tsx
//
// Copies an earlier term's fees into the current term in two steps: a preview
// (each fee with the current term's matching classes, classes with no match,
// and classes no copied fee would cover), then the copy with the officer's
// choices. Classes match by section, level and class name. Fees the current
// term already has are skipped.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useClientAuthFetch } from "@/lib/Useclientauthfetch";
import ConfigPanel from "./Configpanel";
import { SelectField } from "./Configui";
import { SESSIONS_KEY } from "../configutils";
import { formatMoney } from "@/app/dashboard/fees/fees";
import {
  useCopyFees,
  type FeeCopyResult,
} from "@/app/dashboard/fees/hooks/Usefees";

const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "";

interface FeeCopyPanelProps {
  currentTermId: string;
  currency: FeesCurrency;
  onClose: () => void;
  onCopied: (result: FeeCopyResult) => void;
}

interface Choice {
  include: boolean;
  arms: Set<string>;
}

export default function FeeCopyPanel({
  currentTermId,
  currency,
  onClose,
  onCopied,
}: FeeCopyPanelProps) {
  const { clientAuthFetch } = useClientAuthFetch();
  const copy = useCopyFees();
  const [sourceTerm, setSourceTerm] = useState("");
  const [proposal, setProposal] = useState<FeeCopyProposal | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});

  const sessions = useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async () => {
      const { data, error } = await clientAuthFetch<{
        data: {
          id: string;
          name: string;
          terms: { id: string; name: string }[];
        }[];
      }>(`session/list/?school-id=${SCHOOL_ID}`);
      if (error) throw new Error(error.message);
      return data!;
    },
  });
  const terms = (sessions.data?.data ?? []).flatMap((session) =>
    session.terms
      .filter((term) => term.id !== currentTermId)
      .map((term) => ({
        value: term.id,
        label: `${term.name} · ${session.name}`,
      })),
  );

  function preview(termId: string) {
    setSourceTerm(termId);
    setProposal(null);
    if (!termId) return;
    copy.mutate(
      { source_term: termId, preview: true },
      {
        onSuccess: (result) => {
          setProposal(result.data);
          setChoices(
            Object.fromEntries(
              result.data.fees.map((fee) => [
                fee.source_fee.id,
                {
                  include: !fee.skipped,
                  arms: new Set(fee.arms.map((arm) => arm.id)),
                },
              ]),
            ),
          );
        },
      },
    );
  }

  function update(feeId: string, change: (choice: Choice) => Choice) {
    setChoices((current) => ({ ...current, [feeId]: change(current[feeId]) }));
  }

  function confirm() {
    copy.mutate(
      {
        source_term: sourceTerm,
        fees: Object.entries(choices).map(([feeId, choice]) => ({
          source_fee: feeId,
          include: choice.include,
          arms: [...choice.arms],
        })),
      },
      { onSuccess: onCopied },
    );
  }

  const chosen = Object.values(choices).filter(
    (choice) => choice.include,
  ).length;

  return (
    <ConfigPanel
      title="Copy fees from a term"
      subtitle="Preview first; nothing is copied until you confirm."
      submitLabel={`Copy ${chosen} fee${chosen === 1 ? "" : "s"}`}
      isPending={copy.isPending}
      canSubmit={!!proposal && chosen > 0 && !copy.isPending}
      onSubmit={confirm}
      onClose={onClose}
    >
      <div className="space-y-4">
        <SelectField
          id="copy-source"
          label="Copy from"
          value={sourceTerm}
          onChange={preview}
          options={[{ value: "", label: "Choose a term" }, ...terms]}
        />

        {copy.isPending && !proposal && (
          <p className="text-xs text-slate-400">Preparing preview…</p>
        )}

        {proposal && (
          <>
            {proposal.fees.length === 0 && (
              <p className="text-sm text-slate-500">That term has no fees.</p>
            )}
            {proposal.fees.map((fee) => {
              const choice = choices[fee.source_fee.id];
              return (
                <div
                  key={fee.source_fee.id}
                  className="rounded-xl border border-slate-100 px-3 py-2"
                >
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={choice?.include ?? false}
                      disabled={!!fee.skipped}
                      onChange={(event) =>
                        update(fee.source_fee.id, (current) => ({
                          ...current,
                          include: event.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-violet-600"
                    />
                    {fee.source_fee.name} ·{" "}
                    {formatMoney(fee.source_fee.amount, currency)}
                  </label>
                  {fee.skipped ? (
                    <p className="mt-1 text-xs text-slate-400">
                      Skipped: {fee.skipped}
                    </p>
                  ) : (
                    <>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {fee.arms.map((arm) => (
                          <label
                            key={arm.id}
                            className="flex items-center gap-1.5 text-xs text-slate-600"
                          >
                            <input
                              type="checkbox"
                              checked={choice?.arms.has(arm.id) ?? false}
                              onChange={() =>
                                update(fee.source_fee.id, (current) => {
                                  const arms = new Set(current.arms);
                                  if (arms.has(arm.id)) arms.delete(arm.id);
                                  else arms.add(arm.id);
                                  return { ...current, arms };
                                })
                              }
                              className="h-3.5 w-3.5 accent-violet-600"
                            />
                            {arm.label}
                          </label>
                        ))}
                      </div>
                      {fee.unmatched_arms.length > 0 && (
                        <p className="mt-1 text-xs text-amber-700">
                          No matching class this term for:{" "}
                          {fee.unmatched_arms
                            .map((arm) => arm.label)
                            .join(", ")}
                        </p>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {proposal.arms_without_fees.length > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                These classes would have no copied fee:{" "}
                {proposal.arms_without_fees.map((arm) => arm.label).join(", ")}.
                Add fees to them after copying.
              </p>
            )}
          </>
        )}

        {copy.error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {copy.error.message}
          </p>
        )}
      </div>
    </ConfigPanel>
  );
}
