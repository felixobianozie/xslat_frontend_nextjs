// ─────────────────────────────────────────────────────────────────────────────
// types/fees.d.ts
//
// The shapes the fees API returns (fees/views.py and fees/serializers.py).
// Amounts arrive as decimal strings with two places ("45000.00"); the pages
// format them for display and never add them up themselves.
// ─────────────────────────────────────────────────────────────────────────────

type Money = string;

type FeeCategory =
  | "tuition"
  | "admission"
  | "boarding"
  | "feeding"
  | "transport"
  | "books"
  | "uniform"
  | "examination"
  | "external_examination"
  | "development"
  | "pta"
  | "ict"
  | "laboratory"
  | "library"
  | "sports"
  | "extracurricular"
  | "excursion"
  | "medical"
  | "insurance"
  | "extra_lessons"
  | "maintenance"
  | "graduation"
  | "other";

type FeeBoardingScope = "all" | "boarders" | "day";
type FeeRestriction = "view_results";
type PaymentMethod = "cash" | "transfer" | "pos" | "cheque" | "online";
type PaymentSource = "manual" | "bulk" | "integration";
type FeesCurrency = "NGN" | "USD";
/** A student's standing, counting arrears from earlier terms. */
type FeeStanding = "cleared" | "partial" | "owing";
/** One bill's standing for its own term. */
type BillStatus = "unpaid" | "partial" | "paid" | "credit";

// ── Shared pieces ───────────────────────────────────────────────────────────

interface FeesEnvelope<T> {
  message: string;
  data: T;
}

interface FeesPage<T> {
  message: string;
  count: number;
  total_pages: number;
  current_page: number;
  next: string | null;
  previous: string | null;
  data: T[];
}

interface FeesTermBrief {
  id: string;
  name: string;
  session: string;
}

interface FeesArmBrief {
  id: string;
  name: string;
  abbr: string;
  level: string;
  level_abbr: string;
  section: string;
  section_abbr: string;
}

interface FeesStudentBrief {
  id: string;
  public_id: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  gender?: string;
}

interface FeesSchoolHeader {
  id: string;
  name: string;
  abbr: string;
  address: string;
  city: string;
  state: string;
  country: string;
  website: string;
  currency: FeesCurrency;
  payment_instructions: string;
}

/** One fee on a student's bill. */
interface FeeLine {
  id: string;
  fee: {
    id: string;
    name: string;
    category: FeeCategory;
    order: number;
    restrictions: FeeRestriction[];
  };
  amount: Money;
  discount: { id: string; amount: Money; reason: string } | null;
  paid: Money;
  owed: Money;
  /** Set when the fee stopped applying to the student mid-term. */
  ended_on: string | null;
}

/** An earlier-term bill that still owes. */
interface FeeArrearLine {
  bill_id: string;
  term: FeesTermBrief;
  charged: Money;
  paid: Money;
  owed: Money;
}

interface FeesPaymentLine {
  id: string;
  receipt_number: string;
  amount: Money;
  method: PaymentMethod | null;
  source: PaymentSource;
  paid_on: string | null;
  recorded_on: string;
  /** "Tuition (First Term)", one per fee the payment covered. */
  for: string[];
  voided: boolean;
}

// ── Overview (fees/overview/) ───────────────────────────────────────────────

interface FeesOverviewArmRow {
  arm: FeesArmBrief | null;
  students: number;
  cleared: number;
  indebted: number;
  expected: Money;
  collected: Money;
  outstanding: Money;
  arrears: Money;
}

interface FeesOverview {
  term: FeesTermBrief;
  currency: FeesCurrency;
  totals: {
    billed: Money;
    discounts: Money;
    charged: Money;
    collected: Money;
    outstanding: Money;
    credit: Money;
    arrears: Money;
    collection_rate: number;
    students: number;
    students_cleared: number;
    students_owing: number;
  };
  arms: FeesOverviewArmRow[];
  by_category: { category: FeeCategory; charged: Money; paid: Money }[];
  by_method: { method: PaymentMethod | PaymentSource; amount: Money }[];
  takings: { today: Money; this_week: Money };
}

// ── Class fees (fees/arm/) ──────────────────────────────────────────────────

/** The fields of the class-fees response read by the class members tab. */
interface ClassFeeStatusStudent {
  id: string;
  status: FeeStanding;
  /** Null when the student has no bill for the term (no fees apply). */
  bill_id: string | null;
}

interface ClassFeesStudent extends ClassFeeStatusStudent, FeesStudentBrief {
  boarder: boolean;
  totals: {
    charged: Money;
    paid: Money;
    owed: Money;
    credit: Money;
    arrears: Money;
    unallocated: Money;
  };
  items: FeeLine[];
  arrears: FeeArrearLine[];
  payments: FeesPaymentLine[];
}

interface ClassFeesScheduleLine {
  id: string;
  name: string;
  category: FeeCategory;
  amount: Money;
  order: number;
  boarding_scope: FeeBoardingScope;
  restrictions: FeeRestriction[];
}

interface ClassFeesResponse {
  arm: FeesArmBrief;
  term: FeesTermBrief;
  currency: FeesCurrency;
  schedule: ClassFeesScheduleLine[];
  students: ClassFeesStudent[];
}

// ── Bills (bill/list/, bill/detail/) ────────────────────────────────────────

interface BillRow {
  id: string;
  student: FeesStudentBrief;
  arm: FeesArmBrief | null;
  term: FeesTermBrief;
  charged: Money;
  paid: Money;
  owed: Money;
  credit: Money;
  arrears: Money;
  status: BillStatus;
}

interface BillDetail {
  id: string;
  student: FeesStudentBrief;
  term: { id: string; name: string };
  arm: { id: string; name: string; abbr: string } | null;
  charged: Money;
  settled: Money;
  owed: Money;
  status: BillStatus;
  items: FeeLine[];
}

// ── Students (statement, search, invoices) ──────────────────────────────────

interface StatementBill {
  id: string;
  term: FeesTermBrief;
  arm: FeesArmBrief | null;
  charged: Money;
  paid: Money;
  owed: Money;
  credit: Money;
  items: FeeLine[];
  results_withheld_by: string[];
}

type StatementEventType =
  | "charge"
  | "payment"
  | "refund"
  | "credit_moved"
  | "waiver";

interface StatementEvent {
  type: StatementEventType;
  date: string;
  amount: Money | null;
  /** Ready-made wording from the backend; the pages word entries themselves
   * from the fields below. */
  description: string;
  voided: boolean;
  /** Receipt number for payments; the record's id otherwise (a charge's is
   * its bill's id). */
  reference: string;
  balance: Money;
  /** Charges and waivers. */
  term?: FeesTermBrief;
  /** Payments (method may be null for a bulk payment) and refunds. */
  method?: PaymentMethod | null;
  source?: PaymentSource;
  /** Refunds and waivers. */
  reason?: string;
  /** Credit moves. */
  from_term?: FeesTermBrief;
  to_term?: FeesTermBrief;
}

interface FeeStatement {
  school: FeesSchoolHeader;
  student: FeesStudentBrief;
  bills: StatementBill[];
  events: StatementEvent[];
  summary: {
    owed: Money;
    credit_on_bills: Money;
    unallocated: Money;
    balance: Money;
  };
}

interface CounterStudent extends FeesStudentBrief {
  arm: FeesArmBrief | null;
  owed: Money;
  unallocated: Money;
}

interface FeeInvoice {
  bill_id: string;
  student: FeesStudentBrief;
  arm: FeesArmBrief | null;
  items: FeeLine[];
  charged: Money;
  paid: Money;
  owed: Money;
  arrears: FeeArrearLine[];
  arrears_total: Money;
  credit_available: Money;
  total_due: Money;
}

interface FeeInvoices {
  school: FeesSchoolHeader;
  term: FeesTermBrief;
  issued_on: string;
  invoices: FeeInvoice[];
}

// ── Payments ────────────────────────────────────────────────────────────────

interface FeesAllocation {
  id: string;
  amount: Money;
  direction: "in" | "out";
  item: { id: string; fee: { id: string; name: string } };
  bill: { id: string; term: { id: string; name: string } };
  source: "payment" | "transfer" | "refund";
  created_on: string;
}

interface PaymentRecord {
  id: string;
  school: string;
  student: FeesStudentBrief;
  amount: Money;
  source: PaymentSource;
  method: PaymentMethod | "";
  paid_on: string | null;
  reference: string;
  notes: string;
  receipt_number: string;
  recorded_by: string | null;
  voided: boolean;
  voided_on: string | null;
  created_on: string;
  allocations: FeesAllocation[];
  unallocated: Money;
  /** On payment lists: the student's class in the current term, for telling
   * students apart (null when not enrolled this term). */
  arm?: FeesArmBrief | null;
}

interface FeeReceipt {
  school: FeesSchoolHeader;
  receipt_number: string;
  student: FeesStudentBrief;
  arm: FeesArmBrief | null;
  amount: Money;
  method: PaymentMethod | null;
  source: PaymentSource;
  reference: string;
  paid_on: string | null;
  recorded_on: string;
  recorded_by: string | null;
  voided: boolean;
  void_reason: string;
  covered: { fee: string; term: FeesTermBrief; amount: Money }[];
  unallocated: Money;
  outstanding_after: Money;
}

/** Where part of a payment goes: one fee (`item`) or a whole bill. */
type PaymentAllocationInput =
  | { item: string; amount: string }
  | { bill: string; amount: string };

interface MarkPaidResult {
  student: FeesStudentBrief;
  credit_used: Money;
  paid: Money;
  receipt_number: string | null;
  already_clear: boolean;
  error: string;
}

// ── Adjustments ─────────────────────────────────────────────────────────────

interface DiscountRecord {
  id: string;
  item: string;
  amount: Money;
  reason: string;
  granted_by: string | null;
  voided: boolean;
  created_on: string;
}

interface CreditTransferRecord {
  id: string;
  school: string;
  student: string;
  from_bill: string;
  to_bill: string;
  amount: Money;
  applied_by: string | null;
  voided: boolean;
  created_on: string;
  allocations: FeesAllocation[];
}

interface RefundRecord {
  id: string;
  school: string;
  student: string;
  bill: string | null;
  payment: string | null;
  amount: Money;
  method: PaymentMethod;
  refunded_on: string;
  reference: string;
  reason: string;
  voided: boolean;
  created_on: string;
  allocations: FeesAllocation[];
}

interface WaiverRecord {
  id: string;
  school: string;
  bill: string;
  reason: string;
  expires_on: string | null;
  granted_by: string | null;
  voided: boolean;
  created_on: string;
}

// ── Setup (fee-settings/detail/, fee/list/, fee/copy/) ──────────────────────

interface FeeSettingsRecord {
  id: string | null;
  school: string;
  currency: FeesCurrency;
  receipt_prefix: string;
  payment_instructions: string;
  created_on: string | null;
  modified_on: string | null;
}

interface FeeRecord {
  id: string;
  school: string;
  term: string;
  name: string;
  description: string;
  category: FeeCategory;
  amount: Money;
  order: number;
  boarding_scope: FeeBoardingScope;
  restrictions: FeeRestriction[];
  arms: {
    id: string;
    name: string;
    abbr: string;
    level: { id: string; name: string; abbr: string };
  }[];
  excluded_students: FeesStudentBrief[];
  created_on: string;
  modified_on: string;
}

/** What billing changed after a fee change, a copy or a resync. */
interface BillingReport {
  bills_created: number;
  bills_removed: number;
  items_added: number;
  items_updated: number;
  items_restored: number;
  items_ended: number;
  items_removed: number;
  bills_rebalanced: number;
  students_unchanged: number;
  discounts_capped: string[];
}

interface FeeCopyArm {
  id: string;
  label: string;
}

interface FeeCopyProposal {
  fees: {
    source_fee: {
      id: string;
      name: string;
      amount: Money;
      category: FeeCategory;
    };
    arms: FeeCopyArm[];
    unmatched_arms: FeeCopyArm[];
    skipped: string;
  }[];
  arms_without_fees: FeeCopyArm[];
  created?: FeeRecord[];
}

// ── Reports ─────────────────────────────────────────────────────────────────

interface CollectionsReport {
  from: string;
  to: string;
  currency: FeesCurrency;
  totals: { received: Money; refunded: Money; net: Money; payments: number };
  by_day: { date: string; payments: number; amount: Money }[];
  by_method: { method: PaymentMethod | PaymentSource; amount: Money }[];
  by_recorder: { recorded_by: string; amount: Money }[];
  payments: (FeesPaymentLine & {
    student: FeesStudentBrief;
    recorded_by: string | null;
  })[];
}

interface OutstandingReport {
  term: FeesTermBrief;
  currency: FeesCurrency;
  by_arm: {
    arm: FeesArmBrief | null;
    students: number;
    charged: Money;
    collected: Money;
    outstanding: Money;
  }[];
  by_fee: {
    fee: string;
    category: FeeCategory;
    billed: Money;
    discounts: Money;
    paid: Money;
    owed: Money;
  }[];
  arrears_by_age: { this_term: Money; last_term: Money; older: Money };
}

interface AdjustmentsReport {
  from: string;
  to: string;
  discounts: {
    student: FeesStudentBrief;
    /** The bill's term name and its session's name. */
    term: string;
    session: string;
    fee: string;
    amount: Money;
    reason: string;
    granted_by: string;
    on: string;
    voided: boolean;
  }[];
  refunds: {
    student: FeesStudentBrief;
    amount: Money;
    method: PaymentMethod;
    reason: string;
    recorded_by: string | null;
    on: string;
    voided: boolean;
  }[];
  waivers: {
    student: FeesStudentBrief;
    term: string;
    session: string;
    reason: string;
    expires_on: string | null;
    granted_by: string | null;
    on: string;
    voided: boolean;
  }[];
  voids: {
    type: "payment" | "refund" | "waiver" | "discount" | "credit_transfer";
    id: string;
    amount: Money | null;
    reason: string;
    voided_by: string;
    on: string;
  }[];
}
