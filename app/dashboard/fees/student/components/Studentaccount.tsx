"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/student/components/Studentaccount.tsx
//
// One student's fee account at the school, across every term: what they owe,
// their credit and money not yet on any fee, each term's bill, their payments
// and the full history with a running balance.
//
// A "Back" link returns to the page the account was opened from.
//
// Actions: record a payment, place unallocated money, move credit between
// bills, refund, discounts and waivers per term, printing the statement or a
// term's invoice, and voiding payments, refunds, credit moves and waivers.
// ─────────────────────────────────────────

import { useState } from "react";
import { Lock, Printer, Wallet } from "lucide-react";
import { toast } from "react-toastify";
import { personName } from "@/lib/Personname";
import { termDisplayName } from "@/lib/Termname";
import FeesLayout, { FeesButton } from "../../components/Feeslayout";
import { LoadError, LoadingBlock } from "../../components/Loadstate";
import SidePanel from "../../components/Sidepanel";
import PaymentForm, { paymentTargets } from "../../components/Paymentform";
import DiscountPanel from "../../components/Discountpanel";
import WaiverPanel from "../../components/Waiverpanel";
import ReceiptPanel from "../../components/Receiptpanel";
import VoidDialog from "../../components/Voiddialog";
import VoidPaymentButton from "../../components/Voidpaymentbutton";
import { useInvoicePrinter } from "../../components/Invoiceprinter";
import { balanceWords } from "../../statement";
import {
  PrintTarget,
  StatementDocument,
  useFeesPrint,
} from "../../components/Printdocs";
import {
  armCode,
  BILL_STATUS_LABELS,
  formatDate,
  formatMoney,
  genderLabel,
  isPositive,
  paymentMethodLabel,
  toAmount,
} from "../../fees";
import {
  usePayments,
  useStatement,
  useVoidRefund,
  useVoidTransfer,
  useWithdrawWaiver,
} from "../../hooks/Usefees";
import AccountHistory from "./Accounthistory";
import AllocatePanel from "./Allocatepanel";
import RefundPanel from "./Refundpanel";
import TransferPanel from "./Transferpanel";

type Panel =
  | { kind: "pay" | "transfer" | "refund" }
  | { kind: "allocate"; payment: PaymentRecord }
  | { kind: "receipt"; paymentId: string }
  | { kind: "discount" | "waive"; bill: StatementBill }
  | { kind: "void"; event: StatementEvent };

// Back to wherever the account was opened from (see FeesLayout).
const BACK = { label: "Back" };

// A bill's term for headings ("First Term · 2026/2027") and for the payment
// destination options ("First Term, 2026/2027").
const termLabel = (bill: StatementBill) =>
  `${termDisplayName(bill.term.name)} · ${bill.term.session}`;
const termOption = (bill: StatementBill) =>
  `${termDisplayName(bill.term.name)}, ${bill.term.session}`;

/** A bill's own standing for its term. */
function billStatus(bill: StatementBill): BillStatus {
  if (isPositive(bill.credit)) return "credit";
  if (!isPositive(bill.owed)) return "paid";
  return isPositive(bill.paid) ? "partial" : "unpaid";
}

export default function StudentAccount({ studentId }: { studentId: string }) {
  const statement = useStatement(studentId);
  const payments = usePayments({
    "student-id": studentId,
    voided: "all",
    "page-size": 100,
  });
  const invoices = useInvoicePrinter();
  const voidRefund = useVoidRefund();
  const voidTransfer = useVoidTransfer();
  const withdrawWaiver = useWithdrawWaiver();
  const [panel, setPanel] = useState<Panel | null>(null);
  const data = statement.data?.data;
  const { ref, print } = useFeesPrint(() =>
    data ? `Statement ${personName(data.student)}` : "Statement",
  );

  if (statement.isPending) {
    return (
      <FeesLayout title="Fee account" back={BACK}>
        <LoadingBlock />
      </FeesLayout>
    );
  }
  if (statement.isError) {
    return (
      <FeesLayout title="Fee account" back={BACK}>
        <LoadError
          error={statement.error}
          onRetry={() => statement.refetch()}
        />
      </FeesLayout>
    );
  }

  const account = statement.data.data;
  const currency = account.school.currency;
  const money = (value: Money) => formatMoney(value, currency);
  const paymentList = payments.data?.data ?? [];
  const unallocated = paymentList.filter(
    (payment) => !payment.voided && isPositive(payment.unallocated),
  );
  const close = () => setPanel(null);
  const latestArm = account.bills.at(-1)?.arm;

  function voidEvent(event: StatementEvent, reason: string) {
    const body = { id: event.reference, void_reason: reason };
    const request =
      event.type === "refund"
        ? voidRefund.mutateAsync(body)
        : event.type === "credit_moved"
          ? voidTransfer.mutateAsync(body)
          : withdrawWaiver.mutateAsync(body);
    return request.then(() => toast.success("Voided."));
  }

  return (
    <FeesLayout
      back={BACK}
      title={personName(account.student)}
      banner={
        <AccountBanner
          statement={account}
          className={latestArm ? armCode(latestArm) : ""}
          onPay={() => setPanel({ kind: "pay" })}
          onTransfer={() => setPanel({ kind: "transfer" })}
          onRefund={() => setPanel({ kind: "refund" })}
          onPrint={() => print()}
        />
      }
    >
      <section
        aria-label="Balances"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <Figure
          label="Owed"
          value={money(account.summary.owed)}
          tone="text-rose-700"
        />
        <Figure
          label="Credit on bills"
          value={money(account.summary.credit_on_bills)}
          tone="text-emerald-700"
        />
        <Figure
          label="Not yet on a fee"
          value={money(account.summary.unallocated)}
          tone="text-violet-700"
        />
        <Figure
          label="Balance"
          value={money(account.summary.balance)}
          tone="text-slate-800"
        />
      </section>

      {unallocated.length > 0 && (
        <section className="rounded-2xl border border-violet-100 bg-violet-50 p-4">
          <h2 className="text-xs font-semibold text-violet-800">
            Money not yet on any fee
          </h2>
          <ul className="mt-2 space-y-1 text-xs">
            {unallocated.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-violet-900">
                  {payment.receipt_number} · {money(payment.unallocated)}
                </span>
                <button
                  type="button"
                  onClick={() => setPanel({ kind: "allocate", payment })}
                  className="font-semibold text-violet-700 hover:text-violet-900"
                >
                  Place on a bill
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Bills" className="space-y-3">
        <h2 className="text-sm font-bold text-slate-700">Bills</h2>
        {account.bills.length === 0 ? (
          <p className="text-xs text-slate-400">No bills yet.</p>
        ) : (
          [...account.bills].reverse().map((bill) => (
            <article
              key={bill.id}
              className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    {termLabel(bill)}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {bill.arm ? `${armCode(bill.arm)} · ` : ""}
                    {BILL_STATUS_LABELS[billStatus(bill)]}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold text-slate-800">
                    {money(bill.owed)} owed
                  </p>
                  <p className="text-slate-400">
                    {money(bill.paid)} paid of {money(bill.charged)}
                  </p>
                </div>
              </div>
              {bill.results_withheld_by.length > 0 && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800">
                  <Lock size={11} aria-hidden="true" /> Results withheld until{" "}
                  {bill.results_withheld_by.join(", ")}{" "}
                  {bill.results_withheld_by.length === 1 ? "is" : "are"} paid
                </p>
              )}
              <ul className="mt-3 divide-y divide-slate-50 text-xs">
                {bill.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex justify-between gap-3 py-1.5"
                  >
                    <span className="text-slate-600">
                      {item.fee.name}
                      {item.discount &&
                        ` (−${money(item.discount.amount)}: ${item.discount.reason})`}
                      {item.ended_on &&
                        ` · no longer applies from ${formatDate(item.ended_on)}`}
                    </span>
                    <span className="shrink-0 text-slate-700">
                      {money(item.paid)} / {money(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <FeesButton
                  onClick={() => setPanel({ kind: "discount", bill })}
                >
                  Discounts
                </FeesButton>
                <FeesButton onClick={() => setPanel({ kind: "waive", bill })}>
                  Waiver
                </FeesButton>
                <FeesButton
                  onClick={() =>
                    invoices.printInvoices({
                      "student-id": studentId,
                      "term-id": bill.term.id,
                    })
                  }
                  disabled={invoices.loading}
                >
                  Print invoice
                </FeesButton>
              </div>
            </article>
          ))
        )}
      </section>

      <section aria-label="Payments" className="space-y-2">
        <h2 className="text-sm font-bold text-slate-700">Payments</h2>
        {paymentList.length === 0 ? (
          <p className="text-xs text-slate-400">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-slate-50 rounded-2xl border border-slate-100 bg-white px-4 text-xs shadow-sm">
            {paymentList.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span
                  className={
                    payment.voided
                      ? "text-slate-400 line-through"
                      : "text-slate-600"
                  }
                >
                  {formatDate(payment.paid_on ?? payment.created_on)} ·{" "}
                  {paymentMethodLabel(payment.method, payment.source)} ·{" "}
                  {money(payment.amount)}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPanel({ kind: "receipt", paymentId: payment.id })
                    }
                    title="Preview and print the receipt"
                    className="inline-flex cursor-pointer items-center gap-1 font-semibold text-violet-600 hover:text-violet-700"
                  >
                    <Printer size={12} aria-hidden="true" />
                    {payment.receipt_number}
                  </button>
                  {!payment.voided && (
                    <VoidPaymentButton
                      paymentId={payment.id}
                      receiptNumber={payment.receipt_number}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AccountHistory
        statement={account}
        onVoid={(event) => setPanel({ kind: "void", event })}
      />

      {panel?.kind === "pay" && (
        <SidePanel
          title="Record a payment"
          subtitle={personName(account.student)}
          placement="centre"
          onClose={close}
        >
          <PaymentForm
            studentId={studentId}
            currency={currency}
            targets={paymentTargets(
              account.bills.map((bill) => ({
                id: bill.id,
                label: termOption(bill),
                owed: bill.owed,
                items: bill.items,
              })),
              currency,
            )}
            onCancel={close}
            onRecorded={(payment) => {
              toast.success(`Recorded payment ${payment.receipt_number}.`);
              setPanel({ kind: "receipt", paymentId: payment.id });
            }}
          />
        </SidePanel>
      )}
      {panel?.kind === "allocate" && (
        <AllocatePanel
          payment={panel.payment}
          bills={account.bills}
          currency={currency}
          onClose={close}
        />
      )}
      {panel?.kind === "transfer" && (
        <TransferPanel
          bills={account.bills}
          currency={currency}
          onClose={close}
        />
      )}
      {panel?.kind === "refund" && (
        <RefundPanel
          bills={account.bills}
          payments={paymentList}
          currency={currency}
          onClose={close}
        />
      )}
      {panel?.kind === "receipt" && (
        <ReceiptPanel paymentId={panel.paymentId} onClose={close} />
      )}
      {panel?.kind === "discount" && (
        <DiscountPanel
          student={account.student}
          items={panel.bill.items}
          currency={currency}
          onClose={close}
        />
      )}
      {panel?.kind === "waive" && (
        <WaiverPanel
          student={account.student}
          billId={panel.bill.id}
          termLabel={termLabel(panel.bill)}
          onClose={close}
        />
      )}
      {panel?.kind === "void" && (
        <VoidDialog
          title={panel.event.type === "waiver" ? "Withdraw waiver" : "Void"}
          description={`${panel.event.description}. It stays in history but no longer counts.`}
          confirmLabel={panel.event.type === "waiver" ? "Withdraw" : "Void"}
          onClose={close}
          onConfirm={(reason) => voidEvent(panel.event, reason)}
        />
      )}

      <PrintTarget printRef={ref}>
        <StatementDocument statement={account} />
      </PrintTarget>
      {invoices.target}
    </FeesLayout>
  );
}

function Figure({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`mt-1 truncate text-lg font-bold ${tone}`}>{value}</p>
    </div>
  );
}

/** The account's banner: unmistakably the student's fees account, with the
 * student, where the account stands, and its actions. */
function AccountBanner({
  statement,
  className,
  onPay,
  onTransfer,
  onRefund,
  onPrint,
}: {
  statement: FeeStatement;
  className: string;
  onPay: () => void;
  onTransfer: () => void;
  onRefund: () => void;
  onPrint: () => void;
}) {
  const currency = statement.school.currency;
  const position = balanceWords(statement.summary.balance, currency);
  const amount = formatMoney(
    Math.abs(toAmount(statement.summary.balance)),
    currency,
  );
  const headline =
    position.tone === "owed"
      ? `Owes ${amount}`
      : position.tone === "credit"
        ? `In credit ${amount}`
        : "All paid up";
  const headlineTone =
    position.tone === "owed"
      ? "text-rose-300"
      : position.tone === "credit"
        ? "text-emerald-300"
        : "text-amber-100";
  const details = [
    statement.student.public_id,
    genderLabel(statement.student.gender),
    className,
  ].filter(Boolean);

  return (
    <header className="relative overflow-hidden rounded-3xl bg-linear-to-br from-amber-950 via-orange-950 to-stone-900 p-5 text-white shadow-lg sm:p-6">
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-amber-400/15 blur-2xl" />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-200 ring-1 ring-white/10">
            <Wallet size={13} aria-hidden="true" />
            Student fees account
          </p>
          <h1 className="mt-3 truncate text-2xl font-bold leading-tight sm:text-3xl">
            {personName(statement.student)}
          </h1>
          <p className="mt-1 text-xs text-amber-100/80">
            {details.join(" · ")}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-200/70">
            Where the account stands
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums sm:text-2xl ${headlineTone}`}
          >
            {headline}
          </p>
        </div>
      </div>

      <div className="relative mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onPay}
          className="cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-semibold text-amber-950 shadow-sm transition-colors hover:bg-amber-50"
        >
          Record payment
        </button>
        {[
          { label: "Move credit", onClick: onTransfer },
          { label: "Refund", onClick: onRefund },
        ].map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className="cursor-pointer rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/15 transition-colors hover:bg-white/20"
          >
            {action.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onPrint}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/15 transition-colors hover:bg-white/20"
        >
          <Printer size={13} aria-hidden="true" />
          Print statement
        </button>
      </div>
    </header>
  );
}
