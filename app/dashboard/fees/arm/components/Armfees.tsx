"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/arm/components/Armfees.tsx
//
// One class's fees page: the standing and schedule, the student list, and the
// panels it opens (payment, discounts, waiver, receipt, Mark as paid). Class
// actions print every invoice, download the class's bills as CSV, and resync
// the class's bills with its fees.
// ─────────────────────────────────────────

import { useState } from "react";
import { Download, Printer, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import DiscountPanel from "../../components/Discountpanel";
import WaiverPanel from "../../components/Waiverpanel";
import ReceiptPanel from "../../components/Receiptpanel";
import { useInvoicePrinter } from "../../components/Invoiceprinter";
import { useClassFees, useFeesApi, useResyncBills } from "../../hooks/Usefees";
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
  const api = useFeesApi();
  const resync = useResyncBills();
  const invoices = useInvoicePrinter();
  const [panel, setPanel] = useState<Panel | null>(null);
  const data = fees.data?.data;
  const title = data ? `${data.arm.level} ${data.arm.name}` : "Class fees";

  function downloadBills() {
    if (!data) return;
    api
      .downloadCsv(
        "bill/list/",
        { "arm-id": armId, "term-id": data.term.id, ordering: "name" },
        `bills-${title}.csv`,
      )
      .catch((failure: Error) => toast.error(failure.message));
  }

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
      description={data ? `${data.term.name} ${data.term.session}` : undefined}
      actions={
        data && (
          <>
            <FeesButton
              onClick={() =>
                invoices.printInvoices({
                  "arm-id": armId,
                  "term-id": data.term.id,
                })
              }
              disabled={invoices.loading}
            >
              <Printer size={14} /> Print invoices
            </FeesButton>
            <FeesButton onClick={downloadBills}>
              <Download size={14} /> CSV
            </FeesButton>
            <FeesButton onClick={resyncBills} disabled={resync.isPending}>
              <RefreshCw size={14} /> Resync bills
            </FeesButton>
          </>
        )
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
          termLabel={`${data.term.name} ${data.term.session}`}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === "receipt" && (
        <ReceiptPanel
          paymentId={panel.paymentId}
          allowVoid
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
