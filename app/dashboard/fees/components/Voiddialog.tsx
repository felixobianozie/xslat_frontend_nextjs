"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Voiddialog.tsx
//
// Asks for a reason before a payment, refund, credit transfer, discount or
// waiver is voided. Voided records stay in history; the reason is shown in
// the audit report. A refusal from the backend (e.g. "Void that first") is
// shown in the dialog so the officer knows what to correct first.
// ─────────────────────────────────────────

import { useState } from "react";
import SidePanel, { INPUT_CLASSES, PanelField } from "./Sidepanel";
import { FeesButton } from "./Feeslayout";

interface VoidDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
}

export default function VoidDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}: VoidDialogProps) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setPending(true);
    setError("");
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setPending(false);
    }
  }

  return (
    <SidePanel
      title={title}
      onClose={onClose}
      placement="centre"
      footer={
        <>
          <FeesButton onClick={onClose}>Cancel</FeesButton>
          <FeesButton
            tone="danger"
            onClick={handleConfirm}
            disabled={pending || !reason.trim()}
          >
            {pending ? "Working…" : confirmLabel}
          </FeesButton>
        </>
      }
    >
      <p className="text-sm text-slate-600">{description}</p>
      <div className="mt-4">
        <PanelField label="Reason" htmlFor="void-reason">
          <textarea
            id="void-reason"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={INPUT_CLASSES}
            placeholder="e.g. Recorded twice"
          />
        </PanelField>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {error}
        </p>
      )}
    </SidePanel>
  );
}
