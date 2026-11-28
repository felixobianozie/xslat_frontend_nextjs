"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Feeeditor.tsx
//
// Creates or changes one of the current term's fees: name, category, amount,
// order, who it applies to (boarding scope), whether it withholds results
// until paid, the arms it is charged in (grouped by level) and the students
// excluded from it. Saving bills every student it applies to; the tab shows
// what billing changed.
//
// A change sends only the arms and exclusions that differ from the saved fee
// (add_arms/remove_arms, exclude_students/include_students).
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from "react";
import { X } from "lucide-react";
import { personName } from "@/lib/Personname";
import { groupArmsByLevel } from "@/app/dashboard/staff/staffsubjects";
import ConfigPanel from "./Configpanel";
import { SelectField, TextAreaField, TextField, ToggleRow } from "./Configui";
import { useStructureArms } from "../hooks/Usestructure";
import {
  BOARDING_SCOPE_LABELS,
  CATEGORY_LABELS,
} from "@/app/dashboard/fees/fees";
import {
  useCounterSearch,
  useCreateFee,
  useUpdateFee,
  type FeeInput,
  type FeeSaveResult,
} from "@/app/dashboard/fees/hooks/Usefees";

interface FeeEditorProps {
  termId: string;
  /** The fee being changed, or null for a new fee. */
  fee: FeeRecord | null;
  /** Order for a new fee: after the existing ones. */
  nextOrder: number;
  onClose: () => void;
  onSaved: (result: FeeSaveResult) => void;
}

/** The items of `next` missing from `previous`. */
function added(next: Set<string>, previous: Set<string>): string[] {
  return [...next].filter((id) => !previous.has(id));
}

export default function FeeEditor({
  termId,
  fee,
  nextOrder,
  onClose,
  onSaved,
}: FeeEditorProps) {
  const create = useCreateFee();
  const update = useUpdateFee();
  const arms = useStructureArms(termId);
  const savedArms = new Set(fee?.arms.map((arm) => arm.id) ?? []);
  const savedExcluded = new Set(
    fee?.excluded_students.map((student) => student.id) ?? [],
  );

  const [name, setName] = useState(fee?.name ?? "");
  const [category, setCategory] = useState<FeeCategory>(
    fee?.category ?? "tuition",
  );
  const [amount, setAmount] = useState(fee?.amount ?? "");
  const [order, setOrder] = useState(String(fee?.order ?? nextOrder));
  const [scope, setScope] = useState<FeeBoardingScope>(
    fee?.boarding_scope ?? "all",
  );
  const [withholds, setWithholds] = useState(
    fee?.restrictions.includes("view_results") ?? false,
  );
  const [description, setDescription] = useState(fee?.description ?? "");
  const [armIds, setArmIds] = useState<Set<string>>(savedArms);
  const [excluded, setExcluded] = useState<Map<string, FeesStudentBrief>>(
    new Map(
      fee?.excluded_students.map((student) => [student.id, student]) ?? [],
    ),
  );
  const [search, setSearch] = useState("");
  const matches = useCounterSearch(search);
  const error = create.error ?? update.error;

  function toggleArm(id: string) {
    setArmIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function setLevel(ids: string[], on: boolean) {
    setArmIds((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function save() {
    const excludedIds = new Set(excluded.keys());
    const fields: FeeInput = {
      name: name.trim(),
      category,
      amount: Number(amount).toFixed(2),
      order: Number(order) || 0,
      boarding_scope: scope,
      restrictions: withholds ? ["view_results"] : [],
      description: description.trim(),
    };
    const done = { onSuccess: (result: FeeSaveResult) => onSaved(result) };

    if (fee) {
      update.mutate(
        {
          id: fee.id,
          ...fields,
          add_arms: added(armIds, savedArms),
          remove_arms: added(savedArms, armIds),
          exclude_students: added(excludedIds, savedExcluded),
          include_students: added(savedExcluded, excludedIds),
        },
        done,
      );
    } else {
      create.mutate(
        {
          term: termId,
          ...fields,
          add_arms: [...armIds],
          exclude_students: [...excludedIds],
        },
        done,
      );
    }
  }

  const canSubmit =
    name.trim() !== "" &&
    amount !== "" &&
    Number(amount) >= 0 &&
    !create.isPending &&
    !update.isPending;

  return (
    <ConfigPanel
      title={fee ? `Edit ${fee.name}` : "Add a fee"}
      subtitle="Saving bills every student the fee applies to."
      submitLabel={fee ? "Save fee" : "Add fee"}
      isPending={create.isPending || update.isPending}
      canSubmit={canSubmit}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="space-y-4">
        <TextField
          id="fee-name"
          label="Name"
          value={name}
          onChange={setName}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="fee-category"
            label="Category"
            value={category}
            onChange={(value) => setCategory(value as FeeCategory)}
            options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <TextField
            id="fee-amount"
            label="Amount"
            type="number"
            min={0}
            step={0.01}
            value={amount}
            onChange={setAmount}
            required
          />
          <SelectField
            id="fee-scope"
            label="Charged to"
            value={scope}
            onChange={(value) => setScope(value as FeeBoardingScope)}
            options={Object.entries(BOARDING_SCOPE_LABELS).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <TextField
            id="fee-order"
            label="Order"
            type="number"
            min={0}
            value={order}
            onChange={setOrder}
            hint="Lower numbers are paid first when money is not put on a fee."
          />
        </div>
        <ToggleRow
          label="Withhold results until paid"
          description="While this fee is unpaid, students and parents cannot view the term's result (if the school's policy is on). A waiver releases it."
          checked={withholds}
          onChange={setWithholds}
        />
        <TextAreaField
          id="fee-description"
          label="Description"
          value={description}
          onChange={setDescription}
          rows={2}
        />

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-slate-600">
            Charged in
          </legend>
          {arms.isPending ? (
            <p className="text-xs text-slate-400">Loading classes…</p>
          ) : (
            groupArmsByLevel(arms.data?.data ?? []).map((group) => {
              const ids = group.arms.map((arm) => arm.id);
              const allOn = ids.every((id) => armIds.has(id));
              return (
                <div
                  key={group.levelId}
                  className="rounded-xl border border-slate-100 px-3 py-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      {group.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLevel(ids, !allOn)}
                      className="text-xs font-semibold text-violet-600"
                    >
                      {allOn ? "None" : "All"}
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {group.arms.map((arm) => (
                      <label
                        key={arm.id}
                        className="flex items-center gap-1.5 text-xs text-slate-600"
                      >
                        <input
                          type="checkbox"
                          checked={armIds.has(arm.id)}
                          onChange={() => toggleArm(arm.id)}
                          className="h-3.5 w-3.5 accent-violet-600"
                        />
                        {arm.name}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })
          )}
          {armIds.size === 0 && (
            <p className="text-xs text-amber-700">
              With no class chosen, nobody is charged this fee.
            </p>
          )}
        </fieldset>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-600">
            Students excluded
          </p>
          {excluded.size > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {[...excluded.values()].map((student) => (
                <li
                  key={student.id}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                >
                  {personName(student)}
                  <button
                    type="button"
                    aria-label={`Charge ${personName(student)} again`}
                    onClick={() =>
                      setExcluded((current) => {
                        const next = new Map(current);
                        next.delete(student.id);
                        return next;
                      })
                    }
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Find a student to exclude"
            aria-label="Find a student to exclude"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-violet-400 focus:outline-none"
          />
          {search.trim() && matches.data && (
            <ul className="max-h-40 overflow-y-auto rounded-xl border border-slate-100 text-xs">
              {matches.data.data
                .filter((student) => !excluded.has(student.id))
                .map((student) => (
                  <li key={student.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setExcluded((current) =>
                          new Map(current).set(student.id, student),
                        );
                        setSearch("");
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-violet-50"
                    >
                      {personName(student)} · {student.public_id}
                      {student.arm &&
                        ` · ${student.arm.level} ${student.arm.name}`}
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error.message}
          </p>
        )}
      </div>
    </ConfigPanel>
  );
}
