"use client";

// ─────────────────────────────────────────────────────────────────────────────
// BroadsheetDetail.tsx
//
// Orchestrator for the broadsheet detail page. Holds the local UI state
// (which view is active, what's typed in the search box, the print ref) and
// composes the toolbar + legend + active view + grading reference + hidden
// printable template.
//
// Printing: one extended Print control.
//   - The Print part (printer icon, label, arrow) opens a menu of the papers
//     in ../printlayout.ts (A4, A3; landscape only), A4 first. Choosing one
//     prints straight away on that paper.
//   - The ⚙ part opens the page density settings (PrintDensitySettings):
//     subjects per page for A4 and A3 separately, kept for the visit.
//     Printing uses the density of the paper chosen in the Print menu.
//   The two parts work independently: neither opens nor changes the other.
//
// Why does this component own state, not the provider?
//   The view-toggle and search query are pure UI concerns — they don't
//   need to be observable by any other page or persisted across navigation.
//   Keeping them local here means no extra context-value churn and no
//   redundant re-renders in the cognitive/affective/psychomotor tables.
// ─────────────────────────────────────────────────────────────────────────────

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useReactToPrint } from "react-to-print";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Printer,
  Search,
  Settings2,
} from "lucide-react";

import DropdownPanel from "../../../components/Dropdownpanel";
import TableLoader from "../../../components/Tableloader";
import { useBroadsheetDetails } from "../context/BroadsheetDetailsProvider";
import {
  DEFAULT_BROADSHEET_SORT,
  type BroadsheetSort,
  sortForTable,
  sortOptionsForTable,
} from "../broadsheetsort";
import BroadsheetRecordSelector, {
  type BroadsheetView,
} from "./BroadsheetRecordSelector";
import BroadsheetCognitiveView from "./BroadsheetCognitiveView";
import BroadsheetAffectiveView from "./BroadsheetAffectiveView";
import BroadsheetPsychomotorView from "./BroadsheetPsychomotorView";
import BroadsheetGradingReference from "./BroadsheetGradingReference";
import BroadsheetTeachers from "./BroadsheetTeachers";
import PrintableBroadsheet from "./PrintableBroadsheet";
import BroadsheetLegend from "./BroadsheetLegend";
import PrintDensitySettings from "./PrintDensitySettings";
import {
  DEFAULT_PRINT_LAYOUT,
  PRINT_LAYOUT_ORDER,
  PRINT_LAYOUTS,
  type PrintLayoutKey,
} from "../printlayout";

export default function BroadsheetDetail() {
  const { arm, subjects, isPending } = useBroadsheetDetails();

  // What the density settings depend on: the arm's own assessment units (in
  // order), its number of subjects and its grading format.
  const unitLabels = [...(arm?.cognitive_assessment_format?.units ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((unit) => unit.abbr);
  const gradeSymbols = (arm?.cog_grading_format?.grades ?? []).map(
    (grade) => grade.symbol,
  );

  // ── Local UI state ───────────────────────────────────────────────────
  const [view, setView] = useState<BroadsheetView>("cognitive");
  const [searchQuery, setSearchQuery] = useState("");

  // The order of the students in every table and in the printout. The menu
  // hangs from its button in a portal, so a short table cannot clip it.
  const [sort, setSort] = useState<BroadsheetSort>(DEFAULT_BROADSHEET_SORT);
  const [sortOpen, setSortOpen] = useState(false);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);

  // Only the academic table has class positions. On the behaviour and skills
  // tables the position options are left out of the menu, and a position
  // sort shows as the default order there; `sort` itself is kept, so the
  // academic table and the printout return to it.
  const tableHasPositions = view === "cognitive";
  const shownSort = sortForTable(sort, tableHasPositions);
  const sortOptions = sortOptionsForTable(tableHasPositions);
  const activeSortLabel =
    sortOptions.find((option) => option.value === shownSort)?.label ?? "Sort";

  // Ref attached to the hidden PrintableBroadsheet. react-to-print uses this
  // to clone the subtree into a print window. The v3+ API uses `contentRef`
  // (not `content`) — passing a ref directly is the recommended path.
  const printRef = useRef<HTMLDivElement>(null);

  // Dynamic document title for the print preview — includes the arm label
  // so saved PDFs land with a meaningful filename.
  const printTitle = arm
    ? `${arm.level.section.abbr}-${arm.level.abbr}-${arm.abbr}-broadsheet`
    : "broadsheet";

  // The paper layout of the printout and the printer's page size. Set by the
  // Print menu just before printing; A4 landscape until one is chosen.
  const [printLayoutKey, setPrintLayoutKey] =
    useState<PrintLayoutKey>(DEFAULT_PRINT_LAYOUT);
  const printLayout = PRINT_LAYOUTS[printLayoutKey];

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: printTitle,
    pageStyle: `
      @page { size: ${printLayout.pageCss}; margin: ${printLayout.marginMm}mm; }
      @media print {
        body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    `,
  });

  // The Print menu.
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const printTriggerRef = useRef<HTMLButtonElement>(null);

  // Page density: subjects per page for each paper (null = the code-defined
  // default), and which paper the settings popover is adjusting.
  const [density, setDensity] = useState<Record<PrintLayoutKey, number | null>>(
    {
      "a4-landscape": null,
      "a3-landscape": null,
    },
  );
  const [densityPaper, setDensityPaper] =
    useState<PrintLayoutKey>(DEFAULT_PRINT_LAYOUT);
  const [densityOpen, setDensityOpen] = useState(false);
  const densityTriggerRef = useRef<HTMLButtonElement>(null);

  // handlePrint from the latest render: its page size follows printLayout.
  // Updated in a layout effect so it is current as soon as flushSync below
  // has applied a newly chosen layout.
  const latestPrint = useRef(handlePrint);
  useLayoutEffect(() => {
    latestPrint.current = handlePrint;
  }, [handlePrint]);

  // Apply the chosen layout to the printout and the page size, then print.
  function printWithLayout(key: PrintLayoutKey) {
    setPrintMenuOpen(false);
    flushSync(() => setPrintLayoutKey(key));
    latestPrint.current();
  }

  // ── Loading state ────────────────────────────────────────────────────
  // The provider's isPending flag tracks the arm fetch specifically;
  // students/subjects will already be in flight too and will fill in
  // shortly. Showing the table loader at this top level keeps the page
  // simple — no flicker between three nested loaders.
  if (isPending) {
    return <TableLoader rows={8} className="my-4" />;
  }

  return (
    <div className="space-y-6">
      {/* ── Toolbar ──────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* View selector — drives which table renders below. */}
        <BroadsheetRecordSelector value={view} onChange={setView} />

        {/* Right-side cluster: search input + print + download buttons. */}
        <div className="flex flex-col sm:flex-row gap-2 lg:items-center">
          <div className="relative flex-1 sm:flex-none">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search student…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-56 pl-8 pr-3 py-2 text-xs text-slate-600 border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Sort — class position, overall total or gender. Applies to
                every table and to what is printed (position on the academic
                table and the printout only). */}
            <div className="relative">
              <button
                ref={sortTriggerRef}
                type="button"
                onClick={() => setSortOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={sortOpen}
                className={`cursor-pointer flex items-center justify-center gap-1.5 px-3 py-2 text-xs border rounded-xl transition-colors ${
                  shownSort !== DEFAULT_BROADSHEET_SORT
                    ? "border-violet-400 bg-violet-50 text-violet-700"
                    : "border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50"
                }`}
              >
                <ArrowUpDown size={12} />
                <span className="hidden sm:inline">{activeSortLabel}</span>
                <span className="sm:hidden">Sort</span>
              </button>

              <DropdownPanel
                open={sortOpen}
                onClose={() => setSortOpen(false)}
                anchorRef={sortTriggerRef}
                width={224}
                align="right"
                label="Sort students"
              >
                <div className="py-1">
                  {sortOptions.map((option) => {
                    const isActive = shownSort === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSort(option.value);
                          setSortOpen(false);
                        }}
                        className={`cursor-pointer w-full flex items-center justify-between px-4 py-2 text-left text-xs transition-colors ${
                          isActive
                            ? "bg-violet-50 font-semibold text-violet-700"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span>{option.label}</span>
                        {isActive && <Check size={12} />}
                      </button>
                    );
                  })}
                </div>
              </DropdownPanel>
            </div>

            {/* Print — one extended control: the Print part opens the paper
                menu (choosing one prints in it); the ⚙ part opens the page
                density settings. Both use DropdownPanel, like Sort. */}
            <div className="relative flex items-stretch rounded-xl border border-slate-200 bg-white transition-colors hover:border-violet-300">
              <button
                ref={printTriggerRef}
                type="button"
                onClick={() => setPrintMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={printMenuOpen}
                aria-label="Print broadsheet"
                className="cursor-pointer flex items-center justify-center gap-1.5 rounded-l-xl px-3 py-2 text-xs text-slate-700 transition-colors hover:bg-violet-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-200"
              >
                <Printer size={12} />
                <span className="hidden sm:inline">Print</span>
                <ChevronDown
                  size={12}
                  className={`text-slate-400 transition-transform ${printMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              <DropdownPanel
                open={printMenuOpen}
                onClose={() => setPrintMenuOpen(false)}
                anchorRef={printTriggerRef}
                width={200}
                align="right"
                label="Print broadsheet on"
              >
                <div className="py-1">
                  <p className="px-4 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Print on
                  </p>
                  {PRINT_LAYOUT_ORDER.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="menuitem"
                      onClick={() => printWithLayout(key)}
                      className="cursor-pointer w-full flex items-center justify-between gap-3 px-4 py-2 text-left text-xs text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      <span>{PRINT_LAYOUTS[key].label}</span>
                      {key === DEFAULT_PRINT_LAYOUT && (
                        <span className="text-[10px] text-slate-400">
                          Default
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </DropdownPanel>

              {/* ⚙ — page density settings, separate from the Print menu. */}
              <button
                ref={densityTriggerRef}
                type="button"
                onClick={() => setDensityOpen((open) => !open)}
                aria-haspopup="dialog"
                aria-expanded={densityOpen}
                aria-label="Page density settings"
                title="Page density"
                className="cursor-pointer flex items-center justify-center rounded-r-xl border-l border-slate-200 bg-slate-50 px-2.5 text-slate-500 transition-colors hover:bg-violet-100 hover:text-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-200"
              >
                <Settings2 size={13} />
              </button>

              <DropdownPanel
                open={densityOpen}
                onClose={() => setDensityOpen(false)}
                anchorRef={densityTriggerRef}
                width={288}
                align="right"
                role="dialog"
                label="Page density"
              >
                <PrintDensitySettings
                  paper={densityPaper}
                  onPaperChange={setDensityPaper}
                  density={density}
                  onDensityChange={(paper, value) =>
                    setDensity((current) => ({ ...current, [paper]: value }))
                  }
                  unitLabels={unitLabels}
                  subjectCount={subjects.length}
                  gradeSymbols={gradeSymbols}
                />
              </DropdownPanel>
            </div>
          </div>
        </div>
      </div>

      {/* ── Active view ─────────────────────────────────────────────── */}
      {/* Conditionally render rather than show/hide so each table only
          mounts when active — keeps DOM size and React reconciliation light
          when there are 200+ students × 10+ subjects. */}
      {view === "cognitive" && (
        <BroadsheetCognitiveView searchQuery={searchQuery} sort={sort} />
      )}
      {view === "affective" && (
        <BroadsheetAffectiveView searchQuery={searchQuery} sort={sort} />
      )}
      {view === "psychomotor" && (
        <BroadsheetPsychomotorView searchQuery={searchQuery} sort={sort} />
      )}

      {/* ── Grading reference ───────────────────────────────────────── */}
      <BroadsheetGradingReference />

      {/* ── Teachers ────────────────────────────────────
          The class teacher and assistant, then each subject's teachers. */}
      <BroadsheetTeachers
        afterClassTeachers={
          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Key</h3>
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <BroadsheetLegend className="text-xs" />
            </div>
          </div>
        }
      />

      {/* ── Hidden print template ───────────────────────────────────── */}
      {/* Kept in the DOM (not display:none) so refs and layout work, but
          collapsed to zero height so it doesn't take up screen space. */}
      {/* `relative` keeps positioned content inside the template (such as
          screen-reader-only labels) clipped by this zero-height box. */}
      <div className="relative h-0 overflow-hidden" aria-hidden="true">
        <PrintableBroadsheet
          ref={printRef}
          sort={sort}
          layoutKey={printLayoutKey}
          subjectsPerPage={density[printLayoutKey]}
        />
      </div>
    </div>
  );
}
