"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Feestab.tsx
//
// The Fees tab of Configurations, in two views switched by a segmented
// control (like the Subjects tab):
//
//   Fee settings  the school's fee settings, grouped like School Policies:
//                 the currency (fixed once the school has fees), the receipt
//                 prefix and the payment instructions printed on invoices.
//   Term fees     the current term's fees, numbered in payment order (money
//                 not put on a particular fee fills them in this order).
//                 Fees are added, edited, reordered with the arrows, deleted
//                 (with a confirmation; refused while anyone has paid towards
//                 the fee or has a discount on it), copied from an earlier
//                 term, and every bill can be resynced with the fees. After a
//                 change the view shows what billing changed.
//
// Fees can only change while their term is current, so the term view always
// shows the current term. A link opens the term view with
// ?tab=fees&view=term (e.g. the Fees area's "Set up fees" buttons).
// ─────────────────────────────────────────────────────────────────────────────

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Lock, Pencil, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import SlidePanelLayout from "./Slidepanellayout";
import { SettingsFooter, SettingsSection } from "./Settingslayout";
import { ErrorNotice, ListToolbar } from "./Configui";
import FeeEditor from "./Feeeditor";
import FeeCopyPanel from "./Feecopypanel";
import RowActionMenu from "../../components/Rowactionmenu";
import FeeDeleteDialog from "./Feedeletedialog";
import { useCurrentTerm } from "../hooks/Usecurrentterm";
import {
  BOARDING_SCOPE_LABELS,
  CATEGORY_LABELS,
  formatMoney,
} from "@/app/dashboard/fees/fees";
import {
  useFeeList,
  useFeeSettings,
  useResyncBills,
  useSaveFeeSettings,
  useUpdateFee,
} from "@/app/dashboard/fees/hooks/Usefees";

type View = "settings" | "term";

const VIEWS: { id: View; label: string }[] = [
  { id: "settings", label: "Fee settings" },
  { id: "term", label: "Term fees" },
];

// `nextOrder` places a new fee after the existing ones.
type Panel =
  | { kind: "edit"; fee: FeeRecord | null; nextOrder: number }
  | { kind: "copy" };

export default function FeesTab() {
  const { currentTerm } = useCurrentTerm();
  const settings = useFeeSettings();
  const searchParams = useSearchParams();
  const [view, setView] = useState<View>(
    searchParams.get("view") === "term" ? "term" : "settings",
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  const [report, setReport] = useState<BillingReport | null>(null);
  const currency = settings.data?.data.currency ?? "NGN";

  function showReport(next: BillingReport | null | undefined, message: string) {
    toast.success(message);
    setReport(next ?? null);
    setPanel(null);
  }

  const panelContent =
    panel?.kind === "edit" && currentTerm ? (
      <FeeEditor
        termId={currentTerm.id}
        fee={panel.fee}
        nextOrder={panel.nextOrder}
        onClose={() => setPanel(null)}
        onSaved={(result) => showReport(result.billing, result.message)}
      />
    ) : panel?.kind === "copy" && currentTerm ? (
      <FeeCopyPanel
        currentTermId={currentTerm.id}
        currency={currency}
        onClose={() => setPanel(null)}
        onCopied={(result) => showReport(result.billing, result.message)}
      />
    ) : null;

  return (
    <SlidePanelLayout panelOpen={panel !== null} panel={panelContent}>
      <div className="pb-10">
        {/* Segmented control — scrolls sideways on very narrow screens */}
        <div
          role="tablist"
          aria-label="Fees view"
          className="inline-flex max-w-full overflow-x-auto scrollbar-hide rounded-xl border border-slate-200 bg-white p-1 mb-5"
        >
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              onClick={() => setView(item.id)}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
                view === item.id
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-500 hover:text-violet-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {view === "settings" ? (
          <FeeSettings />
        ) : !currentTerm ? (
          <p className="text-sm text-slate-500">
            Set the current session and term in School Calendar to set up fees.
          </p>
        ) : (
          <TermFees
            termId={currentTerm.id}
            title={`Fees for ${currentTerm.name} ${currentTerm.session.name}`}
            currency={currency}
            report={report}
            onDismissReport={() => setReport(null)}
            onResynced={(result) => showReport(result.data, result.message)}
            onAdd={(nextOrder) =>
              setPanel({ kind: "edit", fee: null, nextOrder })
            }
            onEdit={(fee) =>
              setPanel({ kind: "edit", fee, nextOrder: fee.order })
            }
            onCopy={() => setPanel({ kind: "copy" })}
          />
        )}
      </div>
    </SlidePanelLayout>
  );
}

// ── Fee settings ────────────────────────────────────────────────────────────

type SettingsDraft = {
  currency?: FeesCurrency;
  receipt_prefix?: string;
  payment_instructions?: string;
};

function FeeSettings() {
  const settings = useFeeSettings();
  const save = useSaveFeeSettings();
  const [draft, setDraft] = useState<SettingsDraft>({});

  if (settings.isPending) {
    return <p className="text-xs text-slate-400">Loading fee settings…</p>;
  }
  if (settings.isError) {
    return (
      <ErrorNotice
        message={settings.error.message}
        onRetry={() => settings.refetch()}
      />
    );
  }

  const saved = settings.data.data;
  const value = { ...saved, ...draft };
  const changed = (key: keyof SettingsDraft) =>
    key in draft && draft[key] !== saved[key];
  const set = (next: SettingsDraft) =>
    setDraft((previous) => ({ ...previous, ...next }));
  const hasChanges = (Object.keys(draft) as (keyof SettingsDraft)[]).some(
    changed,
  );
  const prefix = (value.receipt_prefix || "RCP").toUpperCase();

  function handleSave() {
    save.mutate(draft, {
      onSuccess: (response) => {
        toast.success(response.message);
        setDraft({});
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <div>
      <SettingsSection title="Currency">
        <FieldRow
          label="Fee currency"
          description="The currency every fee, payment and receipt is in. It cannot change once the school has fees."
          changed={changed("currency")}
          htmlFor="fees-currency"
        >
          <select
            id="fees-currency"
            value={value.currency}
            disabled={save.isPending}
            onChange={(e) => set({ currency: e.target.value as FeesCurrency })}
            className={CONTROL_CLASSES}
          >
            <option value="NGN">Naira (₦)</option>
            <option value="USD">US dollar ($)</option>
          </select>
        </FieldRow>
      </SettingsSection>

      <SettingsSection title="Receipts">
        <FieldRow
          label="Receipt prefix"
          description={`Starts every receipt number. Receipts read like ${prefix}-${new Date().getFullYear()}-000123.`}
          changed={changed("receipt_prefix")}
          htmlFor="fees-prefix"
        >
          <input
            id="fees-prefix"
            value={value.receipt_prefix}
            disabled={save.isPending}
            onChange={(e) => set({ receipt_prefix: e.target.value })}
            className={CONTROL_CLASSES}
          />
        </FieldRow>
      </SettingsSection>

      <SettingsSection title="Invoices">
        <FieldRow
          label="Payment instructions"
          description="Printed on every invoice, e.g. the school's bank account and how to send proof of payment."
          changed={changed("payment_instructions")}
          htmlFor="fees-instructions"
          stacked
        >
          <textarea
            id="fees-instructions"
            rows={4}
            value={value.payment_instructions}
            disabled={save.isPending}
            onChange={(e) => set({ payment_instructions: e.target.value })}
            className={`${CONTROL_CLASSES} sm:w-full`}
          />
        </FieldRow>
      </SettingsSection>

      <SettingsFooter
        hasChanges={hasChanges}
        isSaving={save.isPending}
        onReset={() => setDraft({})}
        onSave={handleSave}
      />
    </div>
  );
}

const CONTROL_CLASSES =
  "w-full sm:w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100 disabled:opacity-60";

// A settings row laid out like School Policies' toggle rows, with a field in
// place of the switch. `stacked` puts the field under the text (for long text).
function FieldRow({
  label,
  description,
  changed,
  htmlFor,
  stacked,
  children,
}: {
  label: string;
  description: string;
  changed: boolean;
  htmlFor: string;
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex flex-col gap-3 py-4 ${
        stacked ? "" : "sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      }`}
    >
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium text-slate-800">
          {label}
          {changed && (
            <span
              className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-violet-500 align-middle"
              title="Not saved yet"
            />
          )}
        </label>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      </div>
      {children}
    </div>
  );
}

// ── Term fees ───────────────────────────────────────────────────────────────

function TermFees({
  termId,
  title,
  currency,
  report,
  onDismissReport,
  onResynced,
  onAdd,
  onEdit,
  onCopy,
}: {
  termId: string;
  title: string;
  currency: FeesCurrency;
  report: BillingReport | null;
  onDismissReport: () => void;
  onResynced: (result: FeesEnvelope<BillingReport>) => void;
  onAdd: (nextOrder: number) => void;
  onEdit: (fee: FeeRecord) => void;
  onCopy: () => void;
}) {
  const fees = useFeeList(termId);
  const updateFee = useUpdateFee();
  const resync = useResyncBills();
  const [deleting, setDeleting] = useState<FeeRecord | null>(null);
  const list = [...(fees.data?.data ?? [])].sort(
    (a, b) => a.order - b.order || a.name.localeCompare(b.name),
  );

  // Swaps a fee's order with its neighbour's.
  function move(index: number, step: -1 | 1) {
    const fee = list[index];
    const other = list[index + step];
    if (!fee || !other) return;
    const fail = { onError: (failure: Error) => toast.error(failure.message) };
    const otherOrder =
      other.order === fee.order ? fee.order + step : other.order;
    updateFee.mutate({ id: fee.id, order: otherOrder }, fail);
    updateFee.mutate({ id: other.id, order: fee.order }, fail);
  }

  return (
    <section>
      <ListToolbar
        title={title}
        description="Numbered in payment order: money not put on a particular fee fills them in this order."
        actionLabel="Add fee"
        onAction={() => onAdd((list.at(-1)?.order ?? 0) + 1)}
        secondaryLabel="Copy from a term"
        onSecondary={onCopy}
        extraActions={[
          {
            label: "Resync bills",
            isPending: resync.isPending,
            onClick: () =>
              resync.mutate(
                {},
                {
                  onSuccess: onResynced,
                  onError: (failure) => toast.error(failure.message),
                },
              ),
          },
        ]}
      />

      {report && <BillingResult report={report} onDismiss={onDismissReport} />}

      {fees.isError ? (
        <ErrorNotice
          message={fees.error.message}
          onRetry={() => fees.refetch()}
        />
      ) : fees.isPending ? (
        <p className="text-xs text-slate-400">Loading fees…</p>
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
          No fees yet. Add one, or copy last term&apos;s.
        </p>
      ) : (
        <ol className="space-y-2">
          {list.map((fee, index) => (
            <li
              key={fee.id}
              className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white px-3 py-3 shadow-sm sm:px-4"
            >
              <span
                className="w-6 shrink-0 text-center text-xs font-semibold text-slate-400"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <div className="flex shrink-0 flex-col">
                <button
                  type="button"
                  aria-label={`Move ${fee.name} up`}
                  disabled={index === 0 || updateFee.isPending}
                  onClick={() => move(index, -1)}
                  className="cursor-pointer text-slate-400 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${fee.name} down`}
                  disabled={index === list.length - 1 || updateFee.isPending}
                  onClick={() => move(index, 1)}
                  className="cursor-pointer text-slate-400 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                  <span className="truncate">{fee.name}</span>
                  {fee.restrictions.includes("view_results") && (
                    <Lock
                      size={12}
                      className="shrink-0 text-amber-700"
                      aria-label="Withholds results until paid"
                    />
                  )}
                </p>
                <p className="text-xs text-slate-400">
                  {CATEGORY_LABELS[fee.category]} ·{" "}
                  {BOARDING_SCOPE_LABELS[fee.boarding_scope]} ·{" "}
                  {fee.arms.length === 0
                    ? "charged in no class"
                    : `${fee.arms.length} class${fee.arms.length === 1 ? "" : "es"}`}
                  {fee.excluded_students.length > 0 &&
                    ` · ${fee.excluded_students.length} excluded`}
                </p>
                {/* On phones the amount sits under the details. */}
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-800 sm:hidden">
                  {formatMoney(fee.amount, currency)}
                </p>
              </div>

              <p className="hidden w-32 shrink-0 text-right text-sm font-bold tabular-nums text-slate-800 sm:block">
                {formatMoney(fee.amount, currency)}
              </p>

              <div className="shrink-0">
                <RowActionMenu
                  id={fee.id}
                  label={`Actions for ${fee.name}`}
                  items={[
                    {
                      label: "Edit fee",
                      icon: <Pencil size={13} />,
                      onClick: () => onEdit(fee),
                    },
                    {
                      label: "Delete fee",
                      icon: <Trash2 size={13} />,
                      onClick: () => setDeleting(fee),
                      danger: true,
                      divider: true,
                    },
                  ]}
                />
              </div>
            </li>
          ))}
        </ol>
      )}

      {deleting && (
        <FeeDeleteDialog
          fee={deleting}
          currency={currency}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}

// ── Billing result ──────────────────────────────────────────────────────────

function BillingResult({
  report,
  onDismiss,
}: {
  report: BillingReport;
  onDismiss: () => void;
}) {
  // Each change with its singular and plural wording ("1 new bill").
  const parts = (
    [
      [report.bills_created, "new bill", "new bills"],
      [report.items_added, "fee added to bills", "fees added to bills"],
      [report.items_updated, "fee updated", "fees updated"],
      [report.items_restored, "fee restored", "fees restored"],
      [
        report.items_ended + report.items_removed,
        "fee ended or removed",
        "fees ended or removed",
      ],
      [report.bills_removed, "empty bill removed", "empty bills removed"],
    ] as const
  )
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => `${count} ${count === 1 ? one : many}`);

  return (
    <div
      role="status"
      className="relative mb-4 rounded-2xl border border-emerald-100 bg-emerald-50 py-3 pl-4 pr-10 text-xs text-emerald-900"
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        title="Dismiss"
        className="absolute right-2 top-2 cursor-pointer rounded-lg p-1 text-emerald-700 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
      >
        <X size={14} aria-hidden="true" />
      </button>

      {parts.length === 0 ? (
        <p className="font-semibold">Every bill was already in step.</p>
      ) : (
        <>
          <p className="font-semibold">Billing updated</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {parts.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}

      {report.discounts_capped.length > 0 && (
        <>
          <p className="mt-2 font-semibold text-amber-800">
            Discounts reduced to fit their fees
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-amber-800">
            {report.discounts_capped.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
