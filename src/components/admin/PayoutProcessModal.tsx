"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { FinanceService } from "@/services/finance.service";
import { UploadService } from "@/services/upload.service";
import type { Payout } from "@/types/api";
import { formatDateTime, formatVnd } from "@/lib/format";
import { getImageUrl } from "@/lib/image-utils";
import { Spinner } from "@/components/admin/AdminUi";

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

type Decision = "paid" | "rejected";

/** Xử lý một yêu cầu rút tiền: xác nhận đã chuyển (ảnh chứng từ hoặc mã giao dịch) hoặc từ chối (cần lý do). */
export function PayoutProcessModal({ payout, onClose, onDone }: { payout: Payout; onClose: () => void; onDone: () => void }) {
  const [decision, setDecision] = useState<Decision>("paid");
  const [transactionId, setTransactionId] = useState("");
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  // Ảnh xem trước tạm (blob:) được thu hồi khi đổi ảnh hoặc đóng hộp
  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview); }, [localPreview]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !submitting) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  const clearProof = () => {
    setProofUrl(null);
    setLocalPreview(null);
    setFileName("");
    setInputKey(k => k + 1);
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.");
      setInputKey(k => k + 1);
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Ảnh tối đa 5 MB.");
      setInputKey(k => k + 1);
      return;
    }
    setProofUrl(null);
    setLocalPreview(URL.createObjectURL(file));
    setFileName(file.name);
    setUploading(true);
    try {
      const { url } = await UploadService.uploadImage(file);
      setProofUrl(url);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Tải ảnh lên không được, vui lòng thử lại.");
      clearProof();
    } finally {
      setUploading(false);
    }
  };

  const hasProof = !!proofUrl || !!transactionId.trim();
  const canSubmit = !submitting && !uploading && (decision === "paid" ? hasProof : !!note.trim());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await FinanceService.processPayout(payout.id, decision === "paid"
        ? {
            status: "paid",
            proofImageUrl: proofUrl ?? undefined,
            transactionId: transactionId.trim() || undefined,
            adminNote: note.trim() || undefined,
          }
        : { status: "rejected", adminNote: note.trim() });
      toast.success(decision === "paid"
        ? `Đã ghi nhận chuyển ${formatVnd(payout.amount)} cho ${payout.businessName ?? "chủ nhà"}`
        : "Đã từ chối, số tiền trả lại số dư của chủ nhà");
      onDone();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Xử lý yêu cầu rút tiền không thành công");
    } finally {
      setSubmitting(false);
    }
  };

  const preview = localPreview ?? (proofUrl ? getImageUrl(proofUrl) : null);
  const inputCls = "w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary";

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/60 backdrop-blur-sm"
      onMouseDown={e => { if (e.target === e.currentTarget && !submitting) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="payout-title"
        className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-start gap-3">
          <div className="min-w-0">
            <h3 id="payout-title" className="text-lg font-black text-slate-900">Xử lý yêu cầu rút tiền #{payout.id}</h3>
            <p className="text-sm text-slate-500">{payout.businessName} · gửi lúc {formatDateTime(payout.createdAt)}</p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Đóng"
            className="shrink-0 h-9 w-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-5">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-sm space-y-2">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Số tiền</span>
              <span className="text-lg font-black text-primary">{formatVnd(payout.amount)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Ngân hàng</span>
              <span className="font-bold text-slate-900 text-right">{payout.bankName}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Số tài khoản</span>
              <span className="font-mono font-bold text-slate-900 text-right break-all">{payout.accountNumber}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Chủ tài khoản</span>
              <span className="font-bold text-slate-900 text-right">{payout.accountHolder}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl" role="radiogroup" aria-label="Cách xử lý">
            {([["paid", "Đã chuyển tiền", "payments"], ["rejected", "Từ chối", "block"]] as const).map(([v, label, icon]) => (
              <button key={v} type="button" role="radio" aria-checked={decision === v} onClick={() => setDecision(v)}
                className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  decision === v ? (v === "paid" ? "bg-white text-emerald-700 shadow-sm" : "bg-white text-rose-700 shadow-sm") : "text-slate-500"
                }`}>
                <span className="material-symbols-outlined text-[18px]">{icon}</span>{label}
              </button>
            ))}
          </div>

          {decision === "paid" ? (
            <>
              <p className="text-sm text-slate-600">
                Chuyển khoản cho chủ nhà xong, rồi nhập <b>mã giao dịch</b> hoặc gửi <b>ảnh chứng từ</b> (cần ít nhất một trong hai).
              </p>
              <label className="block">
                <span className="block text-sm font-bold text-slate-900 mb-1.5">Mã giao dịch ngân hàng</span>
                <input type="text" value={transactionId} onChange={e => setTransactionId(e.target.value)} maxLength={100}
                  placeholder="Ví dụ: FT24321987654" className={inputCls} />
              </label>

              <div>
                <span className="block text-sm font-bold text-slate-900 mb-1.5">Ảnh chứng từ chuyển khoản</span>
                {preview ? (
                  <div className="flex items-center gap-3 p-2 rounded-2xl border border-slate-200">
                    <div className="relative h-20 w-20 shrink-0 rounded-xl overflow-hidden bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={preview} alt="Ảnh chứng từ" className="w-full h-full object-cover" />
                      {uploading && (
                        <span className="absolute inset-0 bg-white/60 flex items-center justify-center text-primary"><Spinner className="size-5" /></span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-medium text-slate-900 truncate">{fileName || "Ảnh chứng từ"}</p>
                      <p className={`text-xs font-bold ${uploading ? "text-slate-500" : "text-emerald-600"}`}>
                        {uploading ? "Đang tải lên..." : "Đã tải lên"}
                      </p>
                    </div>
                    <button type="button" onClick={clearProof} disabled={uploading}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40">
                      <span className="material-symbols-outlined text-[16px]">delete</span>Bỏ ảnh
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1 p-5 rounded-2xl border-2 border-dashed border-slate-200 text-sm text-slate-500 cursor-pointer hover:border-primary hover:text-primary transition-colors">
                    <span className="material-symbols-outlined text-3xl">add_photo_alternate</span>
                    <span className="font-bold">Chọn ảnh chụp màn hình chuyển khoản</span>
                    <span className="text-xs">JPG, PNG, WEBP hoặc GIF, tối đa 5 MB</span>
                    <input key={inputKey} type="file" accept={IMAGE_TYPES.join(",")} className="sr-only"
                      onChange={e => pickFile(e.target.files?.[0])} />
                  </label>
                )}
              </div>

              <label className="block">
                <span className="block text-sm font-bold text-slate-900 mb-1.5">Ghi chú cho chủ nhà <span className="font-normal text-slate-400">(không bắt buộc)</span></span>
                <textarea rows={2} value={note} onChange={e => setNote(e.target.value)} maxLength={500} className={inputCls} />
              </label>
            </>
          ) : (
            <label className="block">
              <span className="block text-sm font-bold text-slate-900 mb-1.5">Lý do từ chối <span className="text-rose-600">*</span></span>
              <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} maxLength={500} autoFocus
                placeholder="Ví dụ: Tên chủ tài khoản không khớp với tên đăng ký, vui lòng cập nhật lại."
                className={inputCls} />
              <span className="block text-xs text-slate-500 mt-1">Chủ nhà sẽ thấy lý do này. Số tiền được trả lại số dư để rút lại.</span>
            </label>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={submitting}
              className="flex-1 px-4 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">
              Để sau
            </button>
            <button type="submit" disabled={!canSubmit}
              className={`flex-[2] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-bold disabled:opacity-40 ${
                decision === "paid" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
              }`}>
              {submitting ? <Spinner /> : <span className="material-symbols-outlined text-[18px]">{decision === "paid" ? "check_circle" : "block"}</span>}
              {decision === "paid" ? "Xác nhận đã chuyển tiền" : "Từ chối yêu cầu"}
            </button>
          </div>
          {decision === "paid" && !hasProof && !uploading && (
            <p className="text-xs text-slate-500 text-center -mt-2">Nhập mã giao dịch hoặc chọn ảnh chứng từ để xác nhận.</p>
          )}
        </form>
      </div>
    </div>
  );
}
