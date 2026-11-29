"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Armfees.tsx
//
// One class's fees page: a banner with the class and the term (and the
// Resync bills action), the standing and schedule, the student list, and the
// panels it opens (payment, discounts, waiver, receipt, Mark as paid). A link
// leads back to the fees overview.
// ─────────────────────────────────────────

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import ButtonLoader from "@/app/dashboard/components/Buttonloader";
import FeesLayout from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import DiscountPanel from "../../components/Discountpanel";
import WaiverPanel from "../../components/Waiverpanel";
import ReceiptPanel from "../../components/Receiptpanel";
import { useInvoicePrinter } from "../../components/Invoiceprinter";
import { termDisplayName } from "@/lib/Termname";
import { armCode } from "../../fees";
import { useClassFees, useResyncBills } from "../../hooks/Usefees";
import ArmSummary from "./Armsummary";
import StudentFeesList from "./Studentfeeslist";
import PaymentPanel from "./Paymentpanel";
import MarkPaidModal from "./Markpaidmodal";

type Panel =
  | { kind: "pay" | "discount" | "waive"; student: ClassFeesStudent }
  | { kind: "receipt"; paymentId: string }
  | { kind: "mark-paid"; students: ClassFeesStudent[] };

export default function ArmFees({ armId }: { armId: string }) {
  const fees = useClassFees(armId);
  const resync = useResyncBills();
  const invoices = useInvoicePrinter();
  const [panel, setPanel] = useState<Panel | null>(null);
  const data = fees.data?.data;
  const title = data ? armCode(data.arm) : "Class fees";

  function resyncBills() {
    resync.mutate(
      { arm: armId },
      {
        onSuccess: (response) => {
          const report = response.data;
          const changed =
            report.bills_created +
            report.items_added +
            report.items_updated +
            report.items_ended +
            report.items_removed +
            report.items_restored;
          toast.success(
            changed === 0
              ? "Bills were already in step with the fees."
              : `Bills updated: ${report.items_added} fees added, ${report.items_ended + report.items_removed} removed or ended.`,
          );
        },
        onError: (failure) => toast.error(failure.message),
      },
    );
  }

  return (
    <FeesLayout
      title={title}
      back={{ label: "Back to fees overview", href: "/dashboard/fees/arms" }}
      banner={
        <ClassBanner
          data={data}
          resyncing={resync.isPending}
          onResync={resyncBills}
        />
      }
    >
      {fees.isPending ? (
        <LoadingBlock />
      ) : fees.isError ? (
        <LoadError error={fees.error} onRetry={() => fees.refetch()} />
      ) : (
        <>
          <ArmSummary data={fees.data.data} />
          <StudentFeesList
            data={fees.data.data}
            onPay={(student) => setPanel({ kind: "pay", student })}
            onDiscount={(student) => setPanel({ kind: "discount", student })}
            onWaive={(student) => setPanel({ kind: "waive", student })}
            onReceipt={(paymentId) => setPanel({ kind: "receipt", paymentId })}
            onMarkPaid={(students) => setPanel({ kind: "mark-paid", students })}
            onInvoice={(student) =>
              invoices.printInvoices({
                "student-id": student.id,
                "term-id": fees.data.data.term.id,
              })
            }
          />
        </>
      )}

      {data && panel?.kind === "pay" && (
        <PaymentPanel
          student={panel.student}
          term={data.term}
          currency={data.currency}
          onClose={() => setPanel(null)}
        />
      )}
      {data && panel?.kind === "discount" && (
        <DiscountPanel
          student={panel.student}
          items={panel.student.items}
          currency={data.currency}
          onClose={() => setPanel(null)}
        />
      )}
      {data && panel?.kind === "waive" && panel.student.bill_id && (
        <WaiverPanel
          student={panel.student}
          billId={panel.student.bill_id}
          termLabel={`${termDisplayName(data.term.name)} · ${data.term.session}`}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === "receipt" && (
        <ReceiptPanel
          paymentId={panel.paymentId}
          onClose={() => setPanel(null)}
        />
      )}
      {data && panel?.kind === "mark-paid" && (
        <MarkPaidModal
          students={panel.students}
          currency={data.currency}
          onClose={() => setPanel(null)}
        />
      )}
      {invoices.target}
    </FeesLayout>
  );
}

/** The class fees banner: the class, its section and the term, with the
 * Resync bills action. */
function ClassBanner({
  data,
  resyncing,
  onResync,
}: {
  data?: ClassFeesResponse;
  resyncing: boolean;
  onResync: () => void;
}) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-linear-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-lg sm:p-6">
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-violet-500/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 right-1/3 h-40 w-40 rounded-full bg-white/5" />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Class fees
          </p>
          <h1 className="mt-1 truncate text-2xl font-bold leading-tight sm:text-3xl">
            {data ? armCode(data.arm) : "…"}
          </h1>
          {data && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-300">{data.arm.section}</span>
              <span className="rounded-full bg-white/10 px-3 py-1 font-semibold text-slate-200 ring-1 ring-white/10">
                {termDisplayName(data.term.name)} · {data.term.session}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onResync}
          disabled={!data || resyncing}
          title="Bring every bill in this class in line with its fees"
          className="relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-80 sm:self-auto"
        >
          <span
            className={`inline-flex items-center gap-1.5 ${resyncing ? "invisible" : ""}`}
          >
            <RefreshCw size={13} aria-hidden="true" />
            Resync bills
          </span>
          {resyncing && (
            <span className="absolute inset-0 flex items-center justify-center">
              <ButtonLoader dotColor="bg-slate-700" />
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
