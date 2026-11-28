"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/components/Sidepanel.tsx
//
// The shell of every fees side panel: a title, a scrolling body and an
// optional footer for the panel's buttons. It stands at the right edge on
// large screens and rises from the bottom on a phone (see Overlay).
// ─────────────────────────────────────────

import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import Overlay from "./Overlay";

interface SidePanelProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  placement?: "side" | "centre";
  children: ReactNode;
}

export default function SidePanel({
  title,
  subtitle,
  onClose,
  footer,
  placement = "side",
  children,
}: SidePanelProps) {
  const titleId = useId();

  return (
    <Overlay onClose={onClose} labelledBy={titleId} placement={placement}>
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="text-sm font-bold text-slate-800">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs text-slate-400">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      {footer && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3">
          {footer}
        </div>
      )}
    </Overlay>
  );
}

/** A labelled form field for fees panels. */
export function PanelField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-600">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

export const INPUT_CLASSES =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100";
