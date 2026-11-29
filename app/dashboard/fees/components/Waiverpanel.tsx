"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Waiverpanel.tsx
//
// Lifts a bill's fee restrictions (e.g. lets the student view results before
// paying) until an expiry date or until withdrawn, and lists the waivers in
// force on that bill.
// ─────────────────────────────────────────

import { useState } from "react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import { formatDate, todayIso } from "../fees";
import {
  useGrantWaiver,
  useWaivers,
  useWithdrawWaiver,
} from "../hooks/Usefees";
import SidePanel, { INPUT_CLASSES, PanelField } from "./Sidepanel";
import { FeesButton } from "./Feeslayout";
import VoidDialog from "./Voiddialog";

interface WaiverPanelProps {
  student: FeesStudentBrief;
  billId: string;
  termLabel: string;
  onClose: () => void;
}

export default function WaiverPanel({
  student,
  billId,
  termLabel,
  onClose,
}: WaiverPanelProps) {
  const waivers = useWaivers({ "student-id": student.id, active: true });
  const grant = useGrantWaiver();
  const withdraw = useWithdrawWaiver();
  const [reason, setReason] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [withdrawing, setWithdrawing] = useState<WaiverRecord | null>(null);
  const active = (waivers.data?.data ?? []).filter(
    (waiver) => waiver.bill === billId,
  );

  function save() {
    grant.mutate(
      {
        bill: billId,
        reason: reason.trim(),
        expires_on: expiresOn || undefined,
      },
      {
        onSuccess: () => {
          toast.success("Waiver granted.");
          setReason("");
          setExpiresOn("");
        },
      },
    );
  }

  return (
    <>
      <SidePanel
        title="Restriction waiver"
        subtitle={`${personName(student)} · ${termLabel}`}
        placement="centre"
        onClose={onClose}
        footer={
          <FeesButton
            tone="primary"
            onClick={save}
            disabled={!reason.trim() || grant.isPending}
          >
            Grant waiver
          </FeesButton>
        }
      >
        <p className="text-sm text-slate-600">
          A waiver lets the student see results withheld for unpaid fees, until
          the expiry date or until it is withdrawn.
        </p>

        <div className="mt-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-500">In force</h3>
          {active.length === 0 ? (
            <p className="text-xs text-slate-400">
              No waiver on this term&apos;s bill.
            </p>
          ) : (
            <ul className="space-y-2">
              {active.map((waiver) => (
                <li
                  key={waiver.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-700">
                      {waiver.reason}
                    </p>
                    <p className="text-slate-400">
                      {waiver.expires_on
                        ? `Until ${formatDate(waiver.expires_on)}`
                        : "Until withdrawn"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWithdrawing(waiver)}
                    className="text-rose-600 hover:text-rose-700"
                  >
                    Withdraw
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 space-y-4">
          <PanelField label="Reason" htmlFor="waiver-reason">
            <input
              id="waiver-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Parent promised to pay by Friday"
              className={INPUT_CLASSES}
            />
          </PanelField>
          <PanelField
            label="Expires on"
            htmlFor="waiver-expiry"
            hint="Optional. The last day the waiver applies."
          >
            <input
              id="waiver-expiry"
              type="date"
              min={todayIso()}
              value={expiresOn}
              onChange={(event) => setExpiresOn(event.target.value)}
              className={INPUT_CLASSES}
            />
          </PanelField>
          {grant.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {grant.error.message}
            </p>
          )}
        </div>
      </SidePanel>
      {withdrawing && (
        <VoidDialog
          title="Withdraw waiver"
          description="The student's results may be withheld again while restrictive fees are unpaid."
          confirmLabel="Withdraw"
          onClose={() => setWithdrawing(null)}
          onConfirm={(voidReason) =>
            withdraw
              .mutateAsync({ id: withdrawing.id, void_reason: voidReason })
              .then(() => toast.success("Waiver withdrawn."))
          }
        />
      )}
    </>
  );
}
