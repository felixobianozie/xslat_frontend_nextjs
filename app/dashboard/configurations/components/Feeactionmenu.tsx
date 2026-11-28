"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Feeactionmenu.tsx
//
// Action menu for each fee in the Fees tab's term fees list, in the style of
// the other row menus (e.g. the arm page's subject menu).
//
// Actions:
//   onEdit    → open the fee editor
//   onDelete  → open the delete confirmation
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

interface FeeActionMenuProps {
  feeId: string;
  feeName: string;
  onEdit: () => void;
  onDelete: () => void;
}

const PANEL_WIDTH = 180;

export default function FeeActionMenu({
  feeId,
  feeName,
  onEdit,
  onDelete,
}: FeeActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setPos({ top: rect.top, left: rect.left - PANEL_WIDTH - 4 });
  }, []);

  useEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKey);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="relative w-fit">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="cursor-pointer p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-slate-500 transition-colors"
        aria-label={`Actions for ${feeName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `fee-action-${feeId}` : undefined}
      >
        <MoreHorizontal size={15} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={`fee-action-${feeId}`}
            role="menu"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: PANEL_WIDTH,
              zIndex: 9999,
            }}
            className="bg-white border border-slate-100 rounded-xl shadow-lg py-1"
            onClick={(e) => e.stopPropagation()}
          >
            <MenuItem
              icon={<Pencil size={13} />}
              label="Edit fee"
              onClick={() => {
                onEdit();
                setOpen(false);
              }}
            />
            <div className="border-t border-slate-50 my-1" />
            <MenuItem
              icon={<Trash2 size={13} />}
              label="Delete fee"
              danger
              onClick={() => {
                onDelete();
                setOpen(false);
              }}
            />
            <span
              aria-hidden="true"
              className="absolute left-full top-2.5 border-[7px] border-t-transparent border-b-transparent border-r-transparent border-l-white"
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`cursor-pointer w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors text-left ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
