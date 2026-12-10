"use client";

// ─────────────────────────────────────────────────────────────────────────────
// MissingRecordsModal.tsx
//
// Opened from a student's Missing Records count on the broadsheet's cognitive
// table. Lists each subject with missing records and the units still blank
// ("Mathematics · Blank: CA2, EXAM"). Exempted subjects are never listed
// (see lib/Missingrecords.ts).
//
// Same chrome as StudentInfoModal: portal, body scroll lock, Escape or a
// backdrop click to close, plus a Close button in the footer.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { personName } from "@/lib/Personname";
import type { MissingRecord } from "@/lib/Missingrecords";

interface MissingRecordsModalProps {
  student: ArmStudent;
  missing: MissingRecord[];
  onClose: () => void;
}

export default function MissingRecordsModal({
  student,
  missing,
  onClose,
}: MissingRecordsModalProps) {
  // Lock body scroll and close on Escape while open.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  const subjectWord = missing.length === 1 ? "subject" : "subjects";

  return createPortal(
    <div
      className="fixed inset-0 z-9999 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="missing-records-title"
    >
      {/* Backdrop — click outside the card to close. */}
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="cursor-pointer absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
      />

      <div className="relative w-full sm:max-w-md bg-white rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h2
              id="missing-records-title"
              className="text-sm font-bold text-slate-800"
            >
              Missing records
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              {personName(student)}
              {student.public_id && ` · ${student.public_id}`} ·{" "}
              {missing.length} {subjectWord}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* One row per subject, with its blank units */}
        <ul className="divide-y divide-slate-100 overflow-y-auto">
          {missing.map((record) => (
            <li
              key={record.subjectId}
              className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs"
            >
              <span className="font-medium text-slate-800">
                {record.subjectName}
              </span>
              {record.blankUnits.length > 0 && (
                <span className="text-right text-slate-500">
                  Blank: {record.blankUnits.join(", ")}
                </span>
              )}
            </li>
          ))}
        </ul>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-100 bg-slate-50">
          <p className="text-[11px] text-slate-500">
            Exempted subjects are not listed. Enter scores from the class
            arm&apos;s Subjects tab.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer shrink-0 px-4 py-2 text-xs border border-slate-200 bg-white text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
