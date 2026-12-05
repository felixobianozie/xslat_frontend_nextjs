"use client";

// ─────────────────────────────────────────────────────────────────────────────
// ArmTabArea.tsx
//
// Owns the active-tab index and renders the corresponding tab content.
// Heavier tabs (Subjects, Results, ClassTeacher, GradingSystem, PassRule) are
// loaded via next/dynamic so the initial page paint isn't blocked by their
// imports.
//
// The open tab is kept in the address as ?tab=<slug> (see TAB_SLUGS), e.g.
// /dashboard/arm?id=<arm id>&tab=subjects, so going back to this page, or
// refreshing it, reopens the same tab:
//   - On load, the tab named in ?tab= opens. A missing or unknown slug opens
//     "Class Members".
//   - Switching tabs rewrites ?tab= with window.history.replaceState. That
//     changes only the address: no request is sent, and the switch replaces
//     the current history entry, so Back leaves the page instead of stepping
//     through the tabs.
// ─────────────────────────────────────────────────────────────────────────────

import dynamic from "next/dynamic";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import ArmTabs from "./Armtabs";
import ClassMembersTab from "./Classmemberstab";
import TableLoader from "../../components/Tableloader";

// Dynamic imports — each tab loads on demand. The fallback uses your shared
// TableLoader so the loading state looks like the rest of the dashboard.
const SubjectsTab = dynamic(() => import("./Subjectstab"), {
  loading: () => <TableLoader rows={4} />,
});
const ResultsTab = dynamic(() => import("./Resultstab"), {
  loading: () => <TableLoader rows={4} />,
});
const ClassTeacherTab = dynamic(() => import("./Classeachertab"), {
  loading: () => <TableLoader rows={2} />,
});
const GradingSystemTab = dynamic(() => import("./Gradingsystemtab"), {
  loading: () => <TableLoader rows={3} />,
});
const PassRuleTab = dynamic(() => import("./Passruletab"), {
  loading: () => <TableLoader rows={3} />,
});

// The ?tab= name of each tab. Keep it in the same order as TAB_NAMES in
// Armtabs.tsx: the position of a slug is the index of its tab.
const TAB_SLUGS: string[] = [
  "members",
  "subjects",
  "results",
  "class-teacher",
  "grading",
  "pass-rule",
];

export default function ArmTabArea() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // indexOf gives -1 for a missing or unknown slug, which Math.max turns into
  // the first tab.
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, TAB_SLUGS.indexOf(searchParams.get("tab") ?? "")),
  );

  function handleTabChange(index: number) {
    setActiveIndex(index);

    // Keep the other query parameters (the arm id) and set only ?tab=.
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", TAB_SLUGS[index]);
    window.history.replaceState(null, "", `${pathname}?${params.toString()}`);
  }

  return (
    <div>
      <ArmTabs activeIndex={activeIndex} onChange={handleTabChange} />

      {/* Only the active tab is rendered so each tab can manage its own slide-in
          panels without affecting sibling tabs. */}
      {activeIndex === 0 && <ClassMembersTab />}
      {activeIndex === 1 && <SubjectsTab />}
      {activeIndex === 2 && <ResultsTab />}
      {activeIndex === 3 && <ClassTeacherTab />}
      {activeIndex === 4 && <GradingSystemTab />}
      {activeIndex === 5 && <PassRuleTab />}
    </div>
  );
}
