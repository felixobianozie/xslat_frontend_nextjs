"use client";

// ─────────────────────────────────────────────────────────────────────────────
// PrintDensitySettings.tsx
//
// The content of the Print control's settings popover: how many subjects go
// on each printed page ("page density"), for A4 and A3 separately.
//
//   [ A4 | A3 ]            which paper to adjust
//   ●───●───◉───●───●       one step per subjects-per-page value
//   3   4   5*  6   7       (* = the code-defined default)
//   5 subjects per page · text 9px · 3 pages
//                          Reset to default
//
// The values come from densityOptions (../printlayout.ts) for the arm's own
// assessment units and subjects, so they change with the arm's setup. The
// readout comes from describePrintDensity, the same plan the printout uses.
// Changes apply at once; printing (from the Print menu) uses the setting of
// the paper chosen there.
//
// The slider is the browser's range input with custom styling, so keyboard
// (arrow keys), touch and screen readers work as usual.
// ─────────────────────────────────────────────────────────────────────────────

import { RotateCcw } from "lucide-react";

import {
  densityOptions,
  describePrintDensity,
  PRINT_LAYOUT_ORDER,
  PRINT_LAYOUTS,
  type PrintLayoutKey,
} from "../printlayout";

// Paper names in the switch: the layouts are landscape only.
const PAPER_NAMES: Record<PrintLayoutKey, string> = {
  "a4-landscape": "A4",
  "a3-landscape": "A3",
};

interface PrintDensitySettingsProps {
  paper: PrintLayoutKey;
  onPaperChange: (paper: PrintLayoutKey) => void;
  // The chosen subjects per page for each paper; null = the default.
  density: Record<PrintLayoutKey, number | null>;
  onDensityChange: (
    paper: PrintLayoutKey,
    subjectsPerPage: number | null,
  ) => void;
  unitLabels: string[];
  subjectCount: number;
  gradeSymbols: string[];
}

export default function PrintDensitySettings({
  paper,
  onPaperChange,
  density,
  onDensityChange,
  unitLabels,
  subjectCount,
  gradeSymbols,
}: PrintDensitySettingsProps) {
  const options = densityOptions(paper, unitLabels, subjectCount);
  const defaultIndex = Math.max(
    0,
    options.findIndex((option) => option.isDefault),
  );
  const chosen = density[paper];
  const chosenIndex =
    chosen === null
      ? defaultIndex
      : Math.max(
          0,
          options.findIndex((option) => option.subjectsPerPage === chosen),
        );
  const readout = describePrintDensity(
    paper,
    unitLabels,
    subjectCount,
    gradeSymbols,
    chosen,
  );

  function choose(index: number) {
    const option = options[index];
    onDensityChange(paper, option.isDefault ? null : option.subjectsPerPage);
  }

  return (
    <div className="flex flex-col gap-3 p-4 text-xs">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Page density
        </p>
        {/* Which paper to adjust */}
        <div
          role="group"
          aria-label="Paper"
          className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
        >
          {PRINT_LAYOUT_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={paper === key}
              aria-label={PRINT_LAYOUTS[key].label}
              onClick={() => onPaperChange(key)}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                paper === key
                  ? "bg-white text-violet-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {PAPER_NAMES[key]}
            </button>
          ))}
        </div>
      </div>

      {options.length > 1 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="print-density" className="sr-only">
            Subjects per page on {PAPER_NAMES[paper]}
          </label>
          <input
            id="print-density"
            type="range"
            min={0}
            max={options.length - 1}
            step={1}
            value={chosenIndex}
            onChange={(event) => choose(Number(event.target.value))}
            aria-valuetext={`${options[chosenIndex].subjectsPerPage} subjects per page`}
            className="w-full cursor-pointer appearance-none bg-transparent focus:outline-none [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-violet-100 [&::-webkit-slider-thumb]:-mt-1.25 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-violet-600 [&::-webkit-slider-thumb]:shadow [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-violet-100 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-violet-600 focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-violet-300"
          />
          {/* One tick per value; the default is marked. */}
          <div className="flex justify-between px-0.5" aria-hidden="true">
            {options.map((option, index) => (
              <span
                key={option.subjectsPerPage}
                className={`w-4 text-center tabular-nums ${
                  index === chosenIndex
                    ? "font-semibold text-violet-700"
                    : "text-slate-400"
                }`}
              >
                {option.subjectsPerPage}
                {option.isDefault && (
                  <span className="block text-[9px]">default</span>
                )}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-slate-500">
          This class arm prints {readout.subjectsPerPage}{" "}
          {readout.subjectsPerPage === 1 ? "subject" : "subjects"} per page; no
          other density is available.
        </p>
      )}

      <p
        role="status"
        className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600"
      >
        <span className="font-semibold text-slate-800">
          {readout.subjectsPerPage}{" "}
          {readout.subjectsPerPage === 1 ? "subject" : "subjects"} per page
        </span>{" "}
        · text {readout.textPx}px · {readout.pages}{" "}
        {readout.pages === 1 ? "page" : "pages"}
      </p>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onDensityChange(paper, null)}
          disabled={chosen === null}
          className="cursor-pointer flex items-center gap-1.5 rounded-lg px-2 py-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <RotateCcw size={11} />
          Reset to default
        </button>
      </div>
    </div>
  );
}
