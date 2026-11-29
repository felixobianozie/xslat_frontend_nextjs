"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Discountpanel.tsx
//
// Grants, changes or removes discounts on one student's fees for one term.
// A change replaces the discount and a removal voids it, so the audit report
// keeps every amount ever applied. Only while the term is current; the
// backend's refusal is shown otherwise.
// ─────────────────────────────────────────

import { useState } from "react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import { formatMoney } from "../fees";
import { useGrantDiscount, useUpdateDiscount } from "../hooks/Usefees";
import SidePanel, { INPUT_CLASSES, PanelField } from "./Sidepanel";
import { FeesButton } from "./Feeslayout";
import VoidDialog from "./Voiddialog";

interface DiscountPanelProps {
  student: FeesStudentBrief;
  items: FeeLine[];
  currency: FeesCurrency;
  onClose: () => void;
}

export default function DiscountPanel({
  student,
  items,
  currency,
  onClose,
}: DiscountPanelProps) {
  const grant = useGrantDiscount();
  const update = useUpdateDiscount();
  const charged = items.filter((item) => !item.ended_on);
  const [itemId, setItemId] = useState(charged[0]?.id ?? "");
  const item = charged.find((line) => line.id === itemId);
  const [amount, setAmount] = useState(item?.discount?.amount ?? "");
  const [reason, setReason] = useState(item?.discount?.reason ?? "");
  const [removing, setRemoving] = useState(false);
  const error = grant.error ?? update.error;

  function choose(id: string) {
    const next = charged.find((line) => line.id === id);
    setItemId(id);
    setAmount(next?.discount?.amount ?? "");
    setReason(next?.discount?.reason ?? "");
  }

  function save() {
    if (!item) return;
    const value = Number(amount).toFixed(2);
    const done = {
      onSuccess: () => {
        toast.success(
          item.discount ? "Discount changed." : "Discount granted.",
        );
        onClose();
      },
    };
    if (item.discount) {
      update.mutate(
        { id: item.discount.id, amount: value, reason: reason.trim() },
        done,
      );
    } else {
      grant.mutate(
        { item: item.id, amount: value, reason: reason.trim() },
        done,
      );
    }
  }

  const canSave =
    !!item &&
    Number(amount) > 0 &&
    reason.trim() !== "" &&
    !grant.isPending &&
    !update.isPending;

  return (
    <>
      <SidePanel
        title="Discounts"
        subtitle={personName(student)}
        placement="centre"
        onClose={onClose}
        footer={
          <>
            {item?.discount && (
              <FeesButton tone="danger" onClick={() => setRemoving(true)}>
                Remove discount
              </FeesButton>
            )}
            <FeesButton tone="primary" onClick={save} disabled={!canSave}>
              {item?.discount ? "Change discount" : "Grant discount"}
            </FeesButton>
          </>
        }
      >
        {charged.length === 0 ? (
          <p className="text-sm text-slate-500">
            This student has no fees to discount.
          </p>
        ) : (
          <div className="space-y-4">
            <PanelField label="Fee" htmlFor="discount-fee">
              <select
                id="discount-fee"
                value={itemId}
                onChange={(event) => choose(event.target.value)}
                className={INPUT_CLASSES}
              >
                {charged.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.fee.name} ({formatMoney(line.amount, currency)})
                    {line.discount ? " · discounted" : ""}
                  </option>
                ))}
              </select>
            </PanelField>
            {item?.discount && (
              <p className="rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-800">
                Current discount: {formatMoney(item.discount.amount, currency)}{" "}
                ({item.discount.reason}). Changing it replaces it; the old one
                is kept in history.
              </p>
            )}
            <PanelField
              label="Discount amount"
              htmlFor="discount-amount"
              hint={
                item
                  ? `No more than ${formatMoney(item.amount, currency)}.`
                  : undefined
              }
            >
              <input
                id="discount-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className={INPUT_CLASSES}
              />
            </PanelField>
            <PanelField label="Reason" htmlFor="discount-reason">
              <input
                id="discount-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Staff child"
                className={INPUT_CLASSES}
              />
            </PanelField>
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
              >
                {error.message}
              </p>
            )}
          </div>
        )}
      </SidePanel>
      {removing && item?.discount && (
        <VoidDialog
          title="Remove discount"
          description={`${item.fee.name} will be charged in full again. The discount is kept in history.`}
          confirmLabel="Remove discount"
          onClose={() => setRemoving(false)}
          onConfirm={(voidReason) =>
            update
              .mutateAsync({ id: item.discount!.id, void_reason: voidReason })
              .then(() => {
                toast.success("Discount removed.");
                onClose();
              })
          }
        />
      )}
    </>
  );
}
