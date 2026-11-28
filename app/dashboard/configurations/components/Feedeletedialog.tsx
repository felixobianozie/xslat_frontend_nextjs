"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Feedeletedialog.tsx
//
// Confirmation modal for deleting one of the current term's fees
// (DELETE fee/detail/).
//
// Deleting stops the fee being charged and takes it off every bill at once.
// The backend refuses while anyone has paid towards the fee or has a discount
// on it (live or voided), so their records stay intact; the refusal is shown
// inside the dialog, and removing the fee's classes in the editor stops the
// charge instead. A deleted fee cannot be restored.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { toast } from "react-toastify";

import ButtonLoader from "../../components/Buttonloader";
import { formatMoney } from "@/app/dashboard/fees/fees";
import { useDeleteFee } from "@/app/dashboard/fees/hooks/Usefees";

interface FeeDeleteDialogProps {
  fee: FeeRecord;
  currency: FeesCurrency;
  onClose: () => void;
}

export default function FeeDeleteDialog({
  fee,
  currency,
  onClose,
}: FeeDeleteDialogProps) {
  const { mutate, isPending } = useDeleteFee();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Close on Escape unless a request is running.
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !isPending) onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isPending, onClose]);

  function handleDelete() {
    setErrorMessage(null);
    mutate(
      { id: fee.id },
      {
        onSuccess: (response) => {
          toast.success(response.message);
          onClose();
        },
        onError: (error) => setErrorMessage(error.message),
      },
    );
  }

  return (
    <div
      className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fee-delete-title"
      onClick={() => {
        if (!isPending) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-red-50 flex items-center justify-center">
              <AlertTriangle size={16} className="text-red-500" />
            </div>
            <h2
              id="fee-delete-title"
              className="text-sm font-bold text-slate-800"
            >
              Delete fee
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="cursor-pointer text-slate-400 hover:text-slate-600 transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-5 text-xs text-slate-700 leading-relaxed space-y-3">
          <p>
            You are about to delete{" "}
            <span className="font-semibold text-slate-900">{fee.name}</span> (
            {formatMoney(fee.amount, currency)}). Students stop being charged
            it, and it comes off their bills straight away.
          </p>
          <div className="flex items-start gap-2 bg-yellow-50 border border-yellow-100 rounded-xl px-3 py-2">
            <AlertTriangle
              size={13}
              className="text-yellow-600 shrink-0 mt-0.5"
            />
            <p className="text-[11px] text-yellow-700">
              This cannot be undone. A fee that anyone has paid towards or has a
              discount on cannot be deleted; remove its classes in the editor
              instead to stop charging it while keeping what was paid.
            </p>
          </div>

          {errorMessage && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
              {errorMessage}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 bg-slate-50 border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="cursor-pointer px-4 py-2 text-xs border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="cursor-pointer relative flex items-center justify-center px-4 py-2 text-xs bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm shadow-red-200"
          >
            <span className={isPending ? "invisible" : ""}>Delete fee</span>
            <span
              className={`absolute inset-0 flex items-center justify-center ${
                isPending ? "" : "invisible"
              }`}
            >
              <ButtonLoader />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
