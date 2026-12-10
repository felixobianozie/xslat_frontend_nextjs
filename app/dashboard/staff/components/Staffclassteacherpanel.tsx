"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Staffclassteacherpanel.tsx
//
// Slide-in panel that makes one staff member the Class Teacher or the
// Assistant Class Teacher of a class arm in the current term. The staff action
// menu opens it. Its look follows ArmAssignTeachersPanel on the Class Arms
// page, which works the other way round (one arm, pick the staff).
//
// The officer picks:
//   - a class, from a dropdown of the current term's arms grouped by section
//     (ClassPicker below). The list opens in the page flow, under the Class
//     field, pushing the rest of the form down. Arms whose results are submitted or approved are
//     listed but can't be picked: the backend refuses to change their
//     teachers.
//   - a role, from two radio options that start unselected.
// Once a class is picked, its current Class Teacher and Assistant are shown,
// and a note says who the new assignment will replace.
//
// One person can't hold both roles in the same class: if this staff member
// already holds one role there, the other role's option is disabled. The role
// they already hold is disabled too, since choosing it would change nothing.
// They can be class teacher of any number of classes.
//
// Saving (PUT arm/detail/fields/) sends only the chosen role's field, so the
// arm's other role is left as it is. The backend allows only active staff,
// arms of the current term, and callers with can_assign_class_teacher.
//
// Data: the current term from the school record (useCurrentTerm) and the
// term's arms with their teachers (useStructureArms) — the same cache as the
// Class Arms and Configurations pages.
// ─────────────────────────────────────────────────────────────────────────────

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { toast } from "react-toastify";

import { useClientAuthFetch } from "@/lib/Useclientauthfetch";
import { apiErrorText } from "@/lib/Apierrortext";
import { personName } from "@/lib/Personname";
import ButtonLoader from "../../components/Buttonloader";
import EmptyState from "../../components/Emptystate";
import TableLoader from "../../components/Tableloader";
import { ErrorNotice } from "../../configurations/components/Configui";
import {
  ARMS_KEY,
  armLabel,
  isArmLocked,
  LoadError,
  SCHOOL_ID,
} from "../../configurations/configutils";
import { useCurrentTerm } from "../../configurations/hooks/Usecurrentterm";
import { useStructureArms } from "../../configurations/hooks/Usestructure";

const NO_READ_PERMISSION =
  "You need permission to view arms to assign class teachers.";

// The two roles, as the arm fields that hold them.
type TeacherRole = "class_teacher" | "ass_class_teacher";

const ROLE_LABELS: Record<TeacherRole, string> = {
  class_teacher: "Class Teacher",
  ass_class_teacher: "Assistant Class Teacher",
};

function otherRole(role: TeacherRole): TeacherRole {
  return role === "class_teacher" ? "ass_class_teacher" : "class_teacher";
}

function teacherName(teacher: ArmTeacher): string {
  return personName(teacher.staff_profile.user);
}

// ── Panel ────────────────────────────────────────────────────────────────────

interface StaffClassTeacherPanelProps {
  show: boolean;
  // Changes each time the panel opens, so every opening starts fresh.
  session: number;
  target: StaffPortfolio | null;
  onClose: () => void;
}

export default function StaffClassTeacherPanel({
  show,
  session,
  target,
  onClose,
}: StaffClassTeacherPanelProps) {
  return (
    <div
      className={`transition-all duration-500 ease-in-out overflow-hidden ${
        show ? "w-full opacity-100" : "w-0 opacity-0 h-0"
      }`}
    >
      {/* The body is keyed by the opening, so its choices reset every time. */}
      {target && <PanelBody key={session} target={target} onClose={onClose} />}
    </div>
  );
}

function PanelBody({
  target,
  onClose,
}: {
  target: StaffPortfolio;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { clientAuthFetch } = useClientAuthFetch();
  const { school, currentTerm } = useCurrentTerm();
  const armsQuery = useStructureArms(currentTerm?.id);

  const [armId, setArmId] = useState("");
  const [role, setRole] = useState<TeacherRole | null>(null);

  const staffName = personName(target.staff_profile.user);
  const arms = useMemo(() => armsQuery.data?.data ?? [], [armsQuery.data]);
  const arm = arms.find((candidate) => candidate.id === armId) ?? null;

  // Whether this staff member holds `someRole` in the chosen arm.
  function holds(someRole: TeacherRole): boolean {
    return arm?.[someRole]?.id === target.id;
  }

  // Why a role can't be chosen for the picked arm, or null when it can.
  function roleBlockReason(someRole: TeacherRole): string | null {
    if (!arm) return null;
    if (holds(someRole)) {
      return `Already the ${ROLE_LABELS[someRole]} of this class.`;
    }
    if (holds(otherRole(someRole))) {
      return `Already the ${ROLE_LABELS[otherRole(someRole)]} of this class, and one person can't hold both roles.`;
    }
    return null;
  }

  function handleArmChange(nextArmId: string) {
    setArmId(nextArmId);
    // Keep the chosen role unless the new class makes it unavailable.
    const nextArm = arms.find((candidate) => candidate.id === nextArmId);
    if (role && nextArm) {
      const holdsChosen = nextArm[role]?.id === target.id;
      const holdsOther = nextArm[otherRole(role)]?.id === target.id;
      if (holdsChosen || holdsOther) setRole(null);
    }
  }

  // The person the assignment will replace, if the role is held by someone else.
  const replaced =
    arm && role && arm[role] && arm[role]!.id !== target.id ? arm[role]! : null;

  const canSubmit =
    !!arm && !!role && !isArmLocked(arm.broadsheet) && !roleBlockReason(role);

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      if (!arm || !role) throw new Error("Choose a class and a role.");
      const { data, error } = await clientAuthFetch<unknown>(
        "arm/detail/fields/",
        {
          method: "PUT",
          body: { id: arm.id, school_id: SCHOOL_ID, [role]: target.id },
        },
      );
      if (error) throw new Error(apiErrorText(error));
      return data;
    },
    onSuccess: () => {
      toast.success(
        `${staffName} is now the ${ROLE_LABELS[role!]} of ${armLabel(arm!)}.`,
      );
      // Every screen that shows an arm's teachers: the arms lists (Class Arms,
      // Configurations, this panel), each arm's detail (arm page and the
      // Class Arms panel), the broadsheet, and the dashboard's counts.
      queryClient.invalidateQueries({ queryKey: ARMS_KEY });
      queryClient.invalidateQueries({ queryKey: ["arm-detail"] });
      queryClient.invalidateQueries({ queryKey: ["broadsheet-arm-detail"] });
      queryClient.invalidateQueries({
        queryKey: ["analytics-arms", SCHOOL_ID],
      });
      onClose();
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not assign the class teacher.",
      );
    },
  });

  // ── Body content, by loading state ─────────────────────────────────────────
  function renderContent() {
    if (school.isPending) return <TableLoader rows={3} />;
    if (school.error) {
      return (
        <ErrorNotice
          message={school.error.message}
          onRetry={() => school.refetch()}
        />
      );
    }
    if (!currentTerm) {
      return (
        <EmptyState
          title="No current term"
          description="Set a current session and term on the School Calendar tab, then create class arms in it."
        />
      );
    }
    if (armsQuery.isPending) return <TableLoader rows={3} />;
    if (armsQuery.error) {
      const refused =
        armsQuery.error instanceof LoadError && armsQuery.error.status === 403;
      return (
        <ErrorNotice
          message={refused ? NO_READ_PERMISSION : armsQuery.error.message}
          onRetry={refused ? undefined : () => armsQuery.refetch()}
        />
      );
    }
    if (arms.length === 0) {
      return (
        <EmptyState
          title="No classes this term"
          description="Create class arms for the current term first."
        />
      );
    }
    return renderForm();
  }

  function renderForm() {
    return (
      <div className="grid grid-cols-1 gap-5 px-5 py-6">
        {/* Staff member being assigned — read-only context block */}
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500">
            Staff Member
          </span>
          <div className="text-sm text-slate-800 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
            {staffName}
            {target.staff_profile.user.public_id && (
              <span className="text-[10px] text-slate-400 ml-2">
                ({target.staff_profile.user.public_id})
              </span>
            )}
          </div>
        </div>

        <ClassPicker
          arms={arms}
          value={armId}
          onChange={handleArmChange}
          staffId={target.id}
        />

        {/* The picked class's current teachers */}
        {arm && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CurrentTeacherCard
              icon={<UserCheck size={14} className="text-violet-600" />}
              label="Current Class Teacher"
              teacher={arm.class_teacher ?? null}
            />
            <CurrentTeacherCard
              icon={<UserPlus size={14} className="text-violet-500" />}
              label="Current Ass. Class Teacher"
              teacher={arm.ass_class_teacher ?? null}
            />
          </div>
        )}

        {/* Role — two options, both unselected at first */}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-medium text-slate-500 mb-1">
            Assign as
          </legend>
          {(["class_teacher", "ass_class_teacher"] as const).map((option) => {
            const reason = roleBlockReason(option);
            return (
              <label
                key={option}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                  reason
                    ? "border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed"
                    : role === option
                      ? "border-violet-300 bg-violet-50 text-slate-800 cursor-pointer"
                      : "border-slate-200 bg-white text-slate-700 hover:border-violet-200 cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="class-teacher-role"
                  value={option}
                  checked={role === option}
                  disabled={!!reason || isPending}
                  onChange={() => setRole(option)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="flex flex-col">
                  <span className="font-medium">{ROLE_LABELS[option]}</span>
                  {reason && (
                    <span className="text-[11px] mt-0.5">{reason}</span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>

        {/* Who will be replaced */}
        {replaced && role && (
          <p
            role="status"
            className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800"
          >
            This will replace {teacherName(replaced)} as {ROLE_LABELS[role]} of{" "}
            {armLabel(arm!)}.
          </p>
        )}
      </div>
    );
  }

  const ready = !school.isPending && !armsQuery.isPending && !!currentTerm;

  return (
    <div className="w-full">
      {/* Back link */}
      <button
        onClick={onClose}
        className="cursor-pointer flex items-center gap-1 text-xs text-red-600 hover:text-red-700 my-5 md:my-8 transition-all hover:scale-105 w-fit"
      >
        <ChevronLeft size={14} />
        <span>Back</span>
      </button>

      {/* Panel card */}
      <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm mb-10 text-black">
        {/* Header */}
        <div className="bg-slate-100 border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-800">
            Assign Class Teacher
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Pick a class and a role for {staffName}
            {currentTerm &&
              ` · ${currentTerm.name}, ${currentTerm.session.name}`}
            .
          </p>
        </div>

        {/* Body */}
        {renderContent()}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 bg-slate-50 border-t border-slate-100 px-5 py-4">
          <button
            onClick={onClose}
            disabled={isPending}
            className="cursor-pointer px-4 py-2 text-xs border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          {ready && (
            <button
              onClick={() => mutate()}
              disabled={!canSubmit || isPending}
              className="cursor-pointer relative flex items-center justify-center gap-2 px-4 py-2 text-xs bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm shadow-violet-200"
            >
              <span className={isPending ? "invisible" : ""}>Assign</span>
              <span
                className={`absolute inset-0 flex items-center justify-center ${
                  isPending ? "" : "invisible"
                }`}
              >
                <ButtonLoader />
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── CurrentTeacherCard ───────────────────────────────────────────────────────
// Read-only block showing who holds a role in the picked class. Same look as
// the cards in ArmAssignTeachersPanel.
function CurrentTeacherCard({
  icon,
  label,
  teacher,
}: {
  icon: React.ReactNode;
  label: string;
  teacher: ArmTeacher | null;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {icon}
        {label}
      </span>
      <div className="text-sm text-slate-700 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
        {teacher ? (
          <div className="flex flex-col">
            <span>{teacherName(teacher)}</span>
            {teacher.staff_profile.user.public_id && (
              <span className="text-[10px] text-slate-400">
                {teacher.staff_profile.user.public_id}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400 text-xs">Not assigned</span>
        )}
      </div>
    </div>
  );
}

// ── ClassPicker ──────────────────────────────────────────────────────────────
// A custom dropdown of the term's arms, grouped by section, in a fixed-height
// list (256px) that scrolls. The list is part of the page flow: it opens
// under the button, full width, and pushes the content below it down rather
// than floating over it. It closes after a pick, on Escape, on Tab, and on a
// click anywhere outside the field.
//
// Keyboard (listbox pattern): Enter, Space or the arrow keys on the button
// open the list. In the list, the arrow keys, Home and End move the
// highlight over the pickable arms, Enter or Space picks one, and Escape
// closes it and returns focus to the button. The highlighted arm is
// announced through aria-activedescendant, so focus stays on the list.
// Moving the mouse over an arm highlights it too.
//
// Each arm shows a tag when this staff member already teaches it, and arms
// whose results are submitted or approved are disabled.
function ClassPicker({
  arms,
  value,
  onChange,
  staffId,
}: {
  arms: ClassArm[];
  value: string;
  onChange: (armId: string) => void;
  staffId: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  // The pointer's last position over the list, to tell real movement from
  // the mouse events browsers send when the list opens or scrolls under a
  // resting pointer (Safari sends them after every scroll).
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  // The arm to highlight when the list next appears; null once it has.
  const openingHighlight = useRef<string | null>(null);
  // The whole field (label, button and list), for outside-click detection.
  const fieldRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const optionId = (armId: string) => `${baseId}-option-${armId}`;

  // Sections in the order their first arm appears (the backend's order).
  const groups = useMemo(() => {
    const bySection = new Map<
      string,
      { id: string; name: string; arms: ClassArm[] }
    >();
    for (const arm of arms) {
      const section = arm.level.section;
      if (!bySection.has(section.id)) {
        bySection.set(section.id, {
          id: section.id,
          name: section.name,
          arms: [],
        });
      }
      bySection.get(section.id)!.arms.push(arm);
    }
    return [...bySection.values()];
  }, [arms]);

  // The arms that can be picked, in display order, for keyboard movement.
  const pickable = useMemo(
    () =>
      groups
        .flatMap((group) => group.arms)
        .filter((arm) => !isArmLocked(arm.broadsheet)),
    [groups],
  );

  const selected = arms.find((arm) => arm.id === value) ?? null;

  function openList() {
    lastPointer.current = null;
    const startId = value || pickable[0]?.id || null;
    openingHighlight.current = startId ?? "";
    setActiveId(startId);
    setOpen(true);
  }

  // React calls this when the list is added to the page (and again on later
  // renders). On the first call after opening, focus the list at once, so the
  // keys below apply from the first key press, and show the highlighted arm.
  function attachList(element: HTMLDivElement | null) {
    listRef.current = element;
    if (element && openingHighlight.current !== null) {
      element.focus();
      scrollToActive(openingHighlight.current || null);
      openingHighlight.current = null;
    }
  }

  function closeList() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  // A click outside the field closes the list.
  useEffect(() => {
    if (!open) return;
    function handleMouseDown(event: globalThis.MouseEvent) {
      if (!fieldRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [open]);

  function pick(armId: string) {
    onChange(armId);
    closeList();
  }

  // True only when the pointer has moved since the last event. The first
  // event just records the position, so a list opening under a resting
  // pointer doesn't take the highlight.
  function pointerMoved(event: MouseEvent): boolean {
    const previous = lastPointer.current;
    lastPointer.current = { x: event.clientX, y: event.clientY };
    return (
      previous !== null &&
      (previous.x !== event.clientX || previous.y !== event.clientY)
    );
  }

  function scrollToActive(armId: string | null) {
    if (!armId) return;
    document
      .getElementById(optionId(armId))
      ?.scrollIntoView({ block: "nearest" });
  }

  function moveActive(next: ClassArm | undefined) {
    if (!next) return;
    setActiveId(next.id);
    scrollToActive(next.id);
  }

  function handleButtonKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      openList();
    }
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = pickable.findIndex((arm) => arm.id === activeId);
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveActive(pickable[Math.min(index + 1, pickable.length - 1)]);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveActive(pickable[Math.max(index - 1, 0)]);
        break;
      case "Home":
        event.preventDefault();
        moveActive(pickable[0]);
        break;
      case "End":
        event.preventDefault();
        moveActive(pickable[pickable.length - 1]);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (activeId) pick(activeId);
        break;
      case "Escape":
        event.preventDefault();
        closeList();
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  }

  return (
    <div ref={fieldRef} className="flex flex-col gap-1">
      <span id={labelId} className="text-xs font-medium text-slate-500">
        Class
      </span>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${baseId}-value`}
        onClick={() => (open ? closeList() : openList())}
        onKeyDown={handleButtonKeyDown}
        className="w-full flex items-center justify-between gap-2 border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white cursor-pointer outline-none transition-all focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
      >
        <span
          id={`${baseId}-value`}
          className={selected ? "text-slate-800" : "text-slate-400"}
        >
          {selected
            ? `${armLabel(selected)} · ${selected.level.section.name}`
            : "— Select a class —"}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          ref={attachList}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={activeId ? optionId(activeId) : undefined}
          onKeyDown={handleListKeyDown}
          className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-sm outline-none focus:border-violet-300"
        >
          {groups.map((group) => (
            <div
              key={group.id}
              role="group"
              aria-labelledby={`${baseId}-group-${group.id}`}
            >
              <div
                id={`${baseId}-group-${group.id}`}
                className="sticky top-0 z-10 bg-white px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400"
              >
                {group.name}
              </div>
              {group.arms.map((arm) => {
                const locked = isArmLocked(arm.broadsheet);
                const isSelected = arm.id === value;
                const isActive = arm.id === activeId;
                const heldRole =
                  arm.class_teacher?.id === staffId
                    ? "Class Teacher"
                    : arm.ass_class_teacher?.id === staffId
                      ? "Assistant"
                      : null;
                return (
                  <div
                    key={arm.id}
                    id={optionId(arm.id)}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={locked}
                    onMouseDown={(event) => event.preventDefault()}
                    // Only real pointer movement moves the highlight, so the
                    // keyboard's highlight isn't overridden when the list
                    // scrolls under a resting pointer.
                    onMouseMove={(event) => {
                      if (pointerMoved(event) && !locked) setActiveId(arm.id);
                    }}
                    onClick={() => !locked && pick(arm.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                      locked
                        ? "text-slate-300 cursor-not-allowed"
                        : isActive
                          ? "bg-violet-50 text-violet-700 cursor-pointer"
                          : "text-slate-700 cursor-pointer"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-3.5 shrink-0">
                        {isSelected && (
                          <Check size={13} className="text-violet-600" />
                        )}
                      </span>
                      <span className="truncate">{armLabel(arm)}</span>
                    </span>
                    {locked ? (
                      <span className="shrink-0 text-[10px]">
                        Results{" "}
                        {arm.broadsheet === "approved"
                          ? "approved"
                          : "submitted"}
                      </span>
                    ) : (
                      heldRole && (
                        <span className="shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                          {heldRole}
                        </span>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
