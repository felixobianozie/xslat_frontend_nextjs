"use client";

// ─────────────────────────────────────────────────────────────────────────────
// StaffActionMenu.tsx
//
// A three-dot button that opens a contextual dropdown with actions for a
// staff portfolio row:
//   View Profile        (navigates to /dashboard/staff-profile?id=...)
//   Roles & Permissions (opens the assignment panel for this staff member)
//   Set Employment      (opens the employment panel for this staff member)
//   Assign Subjects     (opens the subjects panel to assign; disabled unless
//                        the staff member is active, since only active staff
//                        can be assigned)
//   Assign Class Teacher (opens the class teacher panel; disabled unless the
//                        staff member is active, for the same reason)
//   These five are left out for a removed (soft-deleted) row: the API treats
//   a removed portfolio as not existing, so there is nothing to open.
//   Unassign Subjects   (opens the subjects panel to unassign; offered for
//                        every row, so a departed or removed staff member's
//                        subjects can still be taken off them)
//   Invitation actions  — only for staff whose invitation has not been
//                         accepted (inviteState is not null):
//                           Resend Invitation   always
//                           Change Email        unless the invitation is revoked
//                           Revoke Invitation   unless it is already revoked
//   Delete Staff        (danger action)
//
// The dropdown is rendered via a React portal (into document.body) so it
// escapes any overflow-hidden ancestor, including the table wrapper. It is
// positioned with getBoundingClientRect() relative to the viewport, opens
// downward from the trigger, and updates on scroll/resize so it stays anchored
// to the trigger button. Near the end of the page it can extend below the
// screen, so the staff list keeps empty space below its last row for the
// page to scroll into.
//
// Clicks anywhere outside this component automatically close the menu.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  MoreHorizontal,
  Eye,
  Send,
  Mail,
  Ban,
  Trash2,
  ShieldCheck,
  Briefcase,
  BookPlus,
  BookMinus,
  UserCheck,
} from "lucide-react";

interface StaffActionMenuProps {
  portfolioId: string;
  /** The staff member's invitation state; null when there is no open invitation. */
  inviteState: InviteState | null;
  // True for a removed (soft-deleted) row. Its profile, roles and employment
  // cannot be opened.
  isDeleted?: boolean;
  onViewProfile: () => void;
  onAssignRoles: () => void;
  onSetEmployment: () => void;
  // False for a staff member who cannot be assigned subjects (not active).
  canAssignSubjects: boolean;
  onAssignSubjects: () => void;
  // False for a staff member who cannot be made a class teacher (not active).
  canAssignClassTeacher: boolean;
  onAssignClassTeacher: () => void;
  onUnassignSubjects: () => void;
  onResendInvite: () => void;
  onChangeInviteEmail: () => void;
  onRevokeInvite: () => void;
  onDelete: () => void;
}

// Width of the dropdown panel in pixels — must match the `width` style below.
const PANEL_WIDTH = 192; // w-48 = 12rem = 192px at 16px base

export default function StaffActionMenu({
  portfolioId,
  inviteState,
  isDeleted = false,
  onViewProfile,
  onAssignRoles,
  onSetEmployment,
  canAssignSubjects,
  onAssignSubjects,
  canAssignClassTeacher,
  onAssignClassTeacher,
  onUnassignSubjects,
  onResendInvite,
  onChangeInviteEmail,
  onRevokeInvite,
  onDelete,
}: StaffActionMenuProps) {
  const [open, setOpen] = useState(false);

  // Position of the dropdown panel, calculated from the trigger button's rect
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });

  // Ref for the trigger button (used to compute position)
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Ref for the portal panel (used for outside-click detection)
  const panelRef = useRef<HTMLDivElement>(null);

  // ── Compute and store the dropdown's viewport position ──────────────────
  // Called every time the menu opens, and also on scroll/resize so the panel
  // tracks the trigger button even if the page moves while it is open.
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();

    // Align the panel's RIGHT edge with the trigger button's LEFT edge,
    // with a small gap (4 px) so the arrow visually bridges the two.
    const left = rect.left - PANEL_WIDTH - 4;
    // Align the panel's top with the trigger button's top
    const top = rect.top;

    setDropdownPos({ top, left });
  }, []);

  // Re-position whenever the menu opens
  useEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  // Keep the panel anchored while the user scrolls or resizes the viewport
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", updatePosition, true); // capture phase catches nested scrolls
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  // ── Close on outside click ───────────────────────────────────────────────
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      // Ignore clicks inside the trigger button or the dropdown panel itself
      if (
        triggerRef.current?.contains(e.target as Node) ||
        panelRef.current?.contains(e.target as Node)
      )
        return;
      setOpen(false);
    }
    if (open) document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  return (
    // The wrapper only needs to wrap the trigger; the dropdown lives in a portal
    <div className="relative w-fit">
      {/* Trigger button — the three dots */}
      <button
        ref={triggerRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-slate-500 transition-colors"
        aria-label="Staff actions"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <MoreHorizontal size={15} />
      </button>

      {/*
        Portal — renders the dropdown panel directly into <body> so it escapes
        any overflow-hidden ancestor (e.g. the table wrapper div).
        `fixed` positioning + viewport coordinates from getBoundingClientRect
        keeps it visually attached to the trigger button.
      */}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={`staff-action-menu-${portfolioId}`}
            role="menu"
            style={{
              position: "fixed",
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: PANEL_WIDTH,
              zIndex: 9999,
            }}
            className="bg-white border border-slate-100 rounded-xl shadow-lg py-1"
            onClick={(e) => e.stopPropagation()}
          >
            {!isDeleted && (
              <>
                <MenuItem
                  icon={<Eye size={13} />}
                  label="View Profile"
                  onClick={() => {
                    onViewProfile();
                    setOpen(false);
                  }}
                />
                <MenuItem
                  icon={<ShieldCheck size={13} />}
                  label="Roles & Permissions"
                  onClick={() => {
                    onAssignRoles();
                    setOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Briefcase size={13} />}
                  label="Set Employment"
                  onClick={() => {
                    onSetEmployment();
                    setOpen(false);
                  }}
                />
                <MenuItem
                  icon={<BookPlus size={13} />}
                  label="Assign Subjects"
                  disabled={!canAssignSubjects}
                  disabledReason="Only active staff can be assigned subjects"
                  onClick={() => {
                    onAssignSubjects();
                    setOpen(false);
                  }}
                />
                <MenuItem
                  icon={<UserCheck size={13} />}
                  label="Assign Class Teacher"
                  disabled={!canAssignClassTeacher}
                  disabledReason="Only active staff can be assigned as class teachers"
                  onClick={() => {
                    onAssignClassTeacher();
                    setOpen(false);
                  }}
                />
              </>
            )}
            <MenuItem
              icon={<BookMinus size={13} />}
              label="Unassign Subjects"
              onClick={() => {
                onUnassignSubjects();
                setOpen(false);
              }}
            />
            {inviteState && (
              <>
                <MenuItem
                  icon={<Send size={13} />}
                  label="Resend Invitation"
                  onClick={() => {
                    onResendInvite();
                    setOpen(false);
                  }}
                />
                {inviteState !== "revoked" && (
                  <>
                    <MenuItem
                      icon={<Mail size={13} />}
                      label="Change Email"
                      onClick={() => {
                        onChangeInviteEmail();
                        setOpen(false);
                      }}
                    />
                    <MenuItem
                      icon={<Ban size={13} />}
                      label="Revoke Invitation"
                      onClick={() => {
                        onRevokeInvite();
                        setOpen(false);
                      }}
                    />
                  </>
                )}
              </>
            )}
            <div className="border-t border-slate-50 mt-1 pt-1">
              <MenuItem
                icon={<Trash2 size={13} />}
                label="Delete Staff"
                danger
                onClick={() => {
                  onDelete();
                  setOpen(false);
                }}
              />
            </div>

            {/*
              Arrow pointer — points RIGHT toward the three-dot trigger.
              Positioned on the right edge of the panel, vertically centred
              with the trigger button (top-2.5 aligns with the button icon).
            */}
            <span
              aria-hidden="true"
              className="absolute left-full top-2.5 border-[7px] border-t-transparent border-b-transparent border-r-transparent border-l-white
                         drop-shadow-[1px_0_0_#f1f5f9]"
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

// ── Reusable menu item ─────────────────────────────────────────────────────
// A disabled item stays visible so the action can be found, and its
// `disabledReason` shows as a tooltip and is read out by screen readers.
function MenuItem({
  icon,
  label,
  danger = false,
  disabled = false,
  disabledReason,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onClick: () => void;
}) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? disabledReason : undefined}
      aria-label={
        disabled && disabledReason ? `${label}. ${disabledReason}` : undefined
      }
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors text-left
        ${
          disabled
            ? "text-slate-300 cursor-not-allowed"
            : danger
              ? "text-red-500 hover:bg-red-50"
              : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
        }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
