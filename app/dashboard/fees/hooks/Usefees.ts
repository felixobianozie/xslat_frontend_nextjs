"use client";

// ─────────────────────────────────────────
// app/dashboard/fees/hooks/Usefees.ts
//
// The one place the fees pages read and change data, through the fees API.
//
// Every key starts with "fees", and every change refreshes all of them, so
// balances, lists and the class members' fee statuses stay in step after a
// payment, discount, refund or void. A failed request throws a FeesError
// carrying the backend's own message, which the pages show as it is.
// ─────────────────────────────────────────

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useClientAuthFetch } from "@/lib/Useclientauthfetch";

const SCHOOL_ID = process.env.NEXT_PUBLIC_SCHOOL_ID ?? "";

const FEES_KEY = ["fees"] as const;

/** A failed fees request, with the backend's message and status. */
export class FeesError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Params = Record<string, string | number | boolean | undefined | null>;

/** "a/b/" + {x: 1, y: undefined} → "a/b/?school-id=…&x=1". */
function urlFor(path: string, params: Params = {}): string {
  const query = new URLSearchParams({ "school-id": SCHOOL_ID });
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  return `${path}?${query.toString()}`;
}

/** The fees API, bound to the signed-in user. */
export function useFeesApi() {
  const { clientAuthFetch } = useClientAuthFetch();

  async function get<T>(path: string, params?: Params): Promise<T> {
    const { data, error } = await clientAuthFetch<T>(urlFor(path, params));
    if (error) throw new FeesError(error.message, error.status, error.code);
    return data as T;
  }

  async function send<T>(
    method: "POST" | "PUT" | "DELETE",
    path: string,
    body: Record<string, unknown> = {},
  ): Promise<T> {
    // DELETE carries its id in the query string, like the other detail reads.
    const url = method === "DELETE" ? urlFor(path, body as Params) : path;
    const { data, error } = await clientAuthFetch<T>(url, {
      method,
      body: method === "DELETE" ? null : { school_id: SCHOOL_ID, ...body },
    });
    if (error) throw new FeesError(error.message, error.status, error.code);
    return data as T;
  }

  /** Downloads `path` as CSV (`?export=csv`) and saves it as `filename`. */
  async function downloadCsv(path: string, params: Params, filename: string) {
    const { data, error } = await clientAuthFetch<Blob>(
      urlFor(path, { ...params, export: "csv" }),
      { responseType: "blob" },
    );
    if (error) throw new FeesError(error.message, error.status, error.code);
    const url = URL.createObjectURL(data as Blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  return { get, send, downloadCsv };
}

// ── Reading ─────────────────────────────────────────────────────────────────

function useFeesQuery<T>(
  key: string,
  path: string,
  params: Params = {},
  options: { enabled?: boolean; keepPrevious?: boolean } = {},
) {
  const api = useFeesApi();
  return useQuery<T, FeesError>({
    queryKey: [...FEES_KEY, key, params],
    queryFn: () => api.get<T>(path, params),
    enabled: options.enabled ?? true,
    placeholderData: options.keepPrevious ? keepPreviousData : undefined,
    // A refusal or a missing record will not change on a second try.
    retry: (count, error) =>
      count < 1 && error.status !== 403 && error.status !== 404,
  });
}

export const useFeeSettings = () =>
  useFeesQuery<FeesEnvelope<FeeSettingsRecord>>(
    "settings",
    "fee-settings/detail/",
  );

export const useFeesOverview = (termId?: string) =>
  useFeesQuery<FeesEnvelope<FeesOverview>>("overview", "fees/overview/", {
    "term-id": termId,
  });

export const useClassFees = (armId: string) =>
  useFeesQuery<FeesEnvelope<ClassFeesResponse>>(
    "arm",
    "fees/arm/",
    { "arm-id": armId },
    { enabled: !!armId },
  );

export const useFeeList = (termId?: string) =>
  useFeesQuery<FeesEnvelope<FeeRecord[]>>(
    "fee-list",
    "fee/list/",
    { "term-id": termId },
    { enabled: !!termId },
  );

export const useBills = (params: Params) =>
  useFeesQuery<FeesPage<BillRow>>("bills", "bill/list/", params, {
    keepPrevious: true,
  });

export const useStatement = (studentId: string) =>
  useFeesQuery<FeesEnvelope<FeeStatement>>(
    "statement",
    "student-fees/statement/",
    { "student-id": studentId },
    { enabled: !!studentId },
  );

export const useCounterSearch = (search: string) =>
  useFeesQuery<FeesEnvelope<CounterStudent[]>>(
    "search",
    "student-fees/search/",
    { search: search.trim() },
    { enabled: search.trim().length > 0, keepPrevious: true },
  );

export const usePayments = (params: Params) =>
  useFeesQuery<FeesPage<PaymentRecord>>("payments", "payment/list/", params, {
    keepPrevious: true,
  });

export const useReceipt = (paymentId: string | null) =>
  useFeesQuery<FeesEnvelope<FeeReceipt>>(
    "receipt",
    "payment/receipt/",
    { id: paymentId ?? "" },
    { enabled: !!paymentId },
  );

export const useUnallocated = (params: Params) =>
  useFeesQuery<FeesPage<PaymentRecord>>(
    "unallocated",
    "payment/unallocated/",
    params,
    { keepPrevious: true },
  );

export const useWaivers = (params: Params, enabled = true) =>
  useFeesQuery<FeesPage<WaiverRecord>>("waivers", "waiver/list/", params, {
    enabled,
  });

export const useCollections = (dateFrom: string, dateTo: string) =>
  useFeesQuery<FeesEnvelope<CollectionsReport>>(
    "collections",
    "report/collections/",
    { "date-from": dateFrom, "date-to": dateTo },
    { enabled: !!dateFrom && !!dateTo },
  );

export const useOutstanding = (termId?: string) =>
  useFeesQuery<FeesEnvelope<OutstandingReport>>(
    "outstanding",
    "report/outstanding/",
    { "term-id": termId },
  );

export const useAdjustments = (dateFrom: string, dateTo: string) =>
  useFeesQuery<FeesEnvelope<AdjustmentsReport>>(
    "adjustments",
    "report/adjustments/",
    { "date-from": dateFrom, "date-to": dateTo },
    { enabled: !!dateFrom && !!dateTo },
  );

// ── Changing ────────────────────────────────────────────────────────────────

/** A change through the fees API; every fees query refreshes afterwards. */
function useFeesMutation<TBody extends Record<string, unknown>, TResult>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
) {
  const api = useFeesApi();
  const queryClient = useQueryClient();
  return useMutation<TResult, FeesError, TBody>({
    mutationFn: (body) => api.send<TResult>(method, path, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FEES_KEY }),
  });
}

/** Body sent when a payment is recorded. */
interface PaymentInput extends Record<string, unknown> {
  student: string;
  amount: string;
  method: PaymentMethod;
  paid_on: string;
  reference?: string;
  notes?: string;
  allocations?: PaymentAllocationInput[];
}

export const useRecordPayment = () =>
  useFeesMutation<PaymentInput, FeesEnvelope<PaymentRecord>>(
    "POST",
    "payment/list/",
  );

/** Allocates a payment's leftover money (`allocations`) or voids it
 * (`void_reason`). */
export const useUpdatePayment = () =>
  useFeesMutation<
    {
      id: string;
      allocations?: PaymentAllocationInput[];
      void_reason?: string;
    },
    FeesEnvelope<PaymentRecord>
  >("PUT", "payment/detail/");

export const useMarkPaid = () =>
  useFeesMutation<
    { students: string[] },
    FeesEnvelope<{ results: MarkPaidResult[] }>
  >("POST", "payment/mark-paid/");

export const useGrantDiscount = () =>
  useFeesMutation<
    { item: string; amount: string; reason: string },
    FeesEnvelope<DiscountRecord>
  >("POST", "discount/detail/");

/** Changes a discount (`amount`, `reason`) or removes it (`void_reason`). */
export const useUpdateDiscount = () =>
  useFeesMutation<
    { id: string; amount?: string; reason?: string; void_reason?: string },
    FeesEnvelope<DiscountRecord>
  >("PUT", "discount/detail/");

export const useTransferCredit = () =>
  useFeesMutation<
    { from_bill: string; to_bill: string; amount: string },
    FeesEnvelope<CreditTransferRecord>
  >("POST", "credit-transfer/list/");

export const useVoidTransfer = () =>
  useFeesMutation<
    { id: string; void_reason: string },
    FeesEnvelope<CreditTransferRecord>
  >("PUT", "credit-transfer/detail/");

/** Body sent when a refund is recorded: from a bill's credit (`bill`) or a
 * payment's unallocated money (`payment`). */
interface RefundInput extends Record<string, unknown> {
  bill?: string;
  payment?: string;
  amount: string;
  method: PaymentMethod;
  refunded_on: string;
  reason: string;
  reference?: string;
}

export const useRecordRefund = () =>
  useFeesMutation<RefundInput, FeesEnvelope<RefundRecord>>(
    "POST",
    "refund/list/",
  );

export const useVoidRefund = () =>
  useFeesMutation<
    { id: string; void_reason: string },
    FeesEnvelope<RefundRecord>
  >("PUT", "refund/detail/");

export const useGrantWaiver = () =>
  useFeesMutation<
    { bill: string; reason: string; expires_on?: string },
    FeesEnvelope<WaiverRecord>
  >("POST", "waiver/list/");

export const useWithdrawWaiver = () =>
  useFeesMutation<
    { id: string; void_reason: string },
    FeesEnvelope<WaiverRecord>
  >("PUT", "waiver/detail/");

export const useResyncBills = () =>
  useFeesMutation<{ arm?: string }, FeesEnvelope<BillingReport>>(
    "POST",
    "bill/resync/",
  );

export const useSaveFeeSettings = () =>
  useFeesMutation<
    {
      currency?: FeesCurrency;
      receipt_prefix?: string;
      payment_instructions?: string;
    },
    FeesEnvelope<FeeSettingsRecord>
  >("PUT", "fee-settings/detail/");

/** Fields sent when a fee is created or changed. */
export interface FeeInput extends Record<string, unknown> {
  term?: string;
  name?: string;
  description?: string;
  category?: FeeCategory;
  amount?: string;
  order?: number;
  boarding_scope?: FeeBoardingScope;
  restrictions?: FeeRestriction[];
  add_arms?: string[];
  remove_arms?: string[];
  exclude_students?: string[];
  include_students?: string[];
}

/** A fee change's response: the fee and what billing changed. */
export interface FeeSaveResult extends FeesEnvelope<FeeRecord> {
  billing: BillingReport | null;
}

export const useCreateFee = () =>
  useFeesMutation<FeeInput, FeeSaveResult>("POST", "fee/list/");

export const useUpdateFee = () =>
  useFeesMutation<FeeInput & { id: string }, FeeSaveResult>(
    "PUT",
    "fee/detail/",
  );

export const useDeleteFee = () =>
  useFeesMutation<{ id: string }, { message: string }>("DELETE", "fee/detail/");

/** A copy's response: the proposal, and once saved what billing changed. */
export interface FeeCopyResult extends FeesEnvelope<FeeCopyProposal> {
  billing?: BillingReport;
}

export const useCopyFees = () =>
  useFeesMutation<
    {
      source_term: string;
      preview?: boolean;
      fees?: { source_fee: string; include: boolean; arms: string[] }[];
    },
    FeeCopyResult
  >("POST", "fee/copy/");

/** The school's fee currency, for screens whose data does not carry it. */
export function useFeesCurrency(): FeesCurrency {
  const settings = useFeeSettings();
  return settings.data?.data.currency ?? "NGN";
}
