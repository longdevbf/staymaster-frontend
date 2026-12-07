"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { AdminService } from "@/services/admin.service";
import type { AdminSettings } from "@/types/api";
import { formatVnd } from "@/lib/format";
import { invalidatePublicSettings } from "@/lib/settings";
import { confirmDialog } from "@/components/ui/dialog";
import { PageHeader, Spinner } from "@/components/admin/AdminUi";

/** Giữ dạng chuỗi để gõ thoải mái (xoá hết, gõ dấu phẩy...) */
interface Form {
  serviceFeePercent: string;
  taxPercent: string;
  paymentHoldMinutes: string;
  supportEmail: string;
  supportPhone: string;
}

const toForm = (s: AdminSettings): Form => ({
  serviceFeePercent: String(Number(s.serviceFeePercent)),
  taxPercent: String(Number(s.taxPercent)),
  paymentHoldMinutes: String(s.paymentHoldMinutes),
  supportEmail: s.supportEmail ?? "",
  supportPhone: s.supportPhone ?? "",
});

const num = (v: string) => Number(v.replace(",", ".").trim());
/** 10.5 → "10,5%" */
const pct = (n: number) => `${(Number.isFinite(n) ? n : 0).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;

/** Cùng giới hạn với backend để báo lỗi ngay khi gõ */
function validate(f: Form): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {};
  const fee = num(f.serviceFeePercent);
  const tax = num(f.taxPercent);
  const hold = num(f.paymentHoldMinutes);
  if (f.serviceFeePercent.trim() === "" || !Number.isFinite(fee) || fee < 0 || fee > 50) e.serviceFeePercent = "Nhập từ 0 đến 50.";
  if (f.taxPercent.trim() === "" || !Number.isFinite(tax) || tax < 0 || tax > 30) e.taxPercent = "Nhập từ 0 đến 30.";
  if (f.paymentHoldMinutes.trim() === "" || !Number.isInteger(hold) || hold < 5 || hold > 1440) e.paymentHoldMinutes = "Nhập số phút từ 5 đến 1440.";
  if (!f.supportEmail.trim()) e.supportEmail = "Nhập email hỗ trợ (khách thấy email này khi cần giúp).";
  else if (!/^\S+@\S+\.\S+$/.test(f.supportEmail.trim())) e.supportEmail = "Email chưa đúng, ví dụ hotro@tenmien.vn.";
  if (!f.supportPhone.trim()) e.supportPhone = "Nhập số điện thoại hỗ trợ.";
  return e;
}

function Example({ feePercent, taxPercent }: { feePercent: number; taxPercent: number }) {
  const nightly = 1_000_000;
  const nights = 2;
  const subtotal = nightly * nights;
  // Cách tính giống backend: phí và thuế đều tính trên tiền phòng, làm tròn tới đồng
  const fee = Math.round((subtotal * (Number.isFinite(feePercent) ? feePercent : 0)) / 100);
  const tax = Math.round((subtotal * (Number.isFinite(taxPercent) ? taxPercent : 0)) / 100);
  const total = subtotal + fee + tax;
  const host = total - fee;
  return (
    <section className="bg-slate-900 text-white rounded-3xl p-5 space-y-4">
      <div>
        <h2 className="font-black">Ví dụ với mức đang nhập</h2>
        <p className="text-sm text-white/70 mt-1">
          Phòng {formatVnd(nightly)}/đêm × {nights} đêm → khách trả <b className="text-white">{formatVnd(total)}</b>,
          chủ nhà nhận <b className="text-white">{formatVnd(host)}</b>.
        </p>
      </div>
      <dl className="text-sm divide-y divide-white/10">
        {[
          ["Tiền phòng", formatVnd(subtotal)],
          [`Phí dịch vụ (${pct(feePercent)})`, `+ ${formatVnd(fee)}`],
          [`Thuế (${pct(taxPercent)})`, `+ ${formatVnd(tax)}`],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-2">
            <dt className="text-white/70">{k}</dt>
            <dd className="font-bold">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 py-2">
          <dt className="font-bold">Khách trả</dt>
          <dd className="text-lg font-black">{formatVnd(total)}</dd>
        </div>
        <div className="flex justify-between gap-3 py-2">
          <dt className="text-white/70">Chủ nhà nhận (tiền phòng + thuế)</dt>
          <dd className="font-bold text-emerald-300">{formatVnd(host)}</dd>
        </div>
        <div className="flex justify-between gap-3 py-2">
          <dt className="text-white/70">StayMaster giữ (phí dịch vụ)</dt>
          <dd className="font-bold">{formatVnd(fee)}</dd>
        </div>
      </dl>
      <p className="text-xs text-white/50">Đêm thứ Sáu, thứ Bảy dùng giá cuối tuần của phòng nếu chủ nhà có đặt.</p>
    </section>
  );
}

function Field({ label, help, error, suffix, children }: {
  label: string; help: string; error?: string; suffix?: string; children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-bold text-slate-900">{label}</span>
      <div className="flex items-stretch">
        <div className="flex-1 min-w-0">{children}</div>
        {suffix && (
          <span className="shrink-0 flex items-center px-3 -ml-px rounded-r-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">{suffix}</span>
        )}
      </div>
      {error ? <p className="text-xs font-bold text-rose-600">{error}</p> : <p className="text-xs text-slate-500">{help}</p>}
    </div>
  );
}

export default function AdminSettingsPage() {
  const [saved, setSaved] = useState<AdminSettings | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    let alive = true;
    AdminService.getSettings()
      .then(s => {
        if (!alive) return;
        setSaved(s);
        setForm(toForm(s));
      })
      .catch(err => { if (alive) setLoadError(err instanceof ApiError ? err.message : "Không tải được cấu hình"); });
    return () => { alive = false; };
  }, []);

  if (loadError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Cấu hình" />
        <p className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{loadError}</p>
      </div>
    );
  }
  if (!form || !saved) {
    return (
      <div className="space-y-6">
        <PageHeader title="Cấu hình" subtitle="Phí, thuế, thời gian giữ phòng và liên hệ hỗ trợ." />
        <p className="text-slate-500">Đang tải...</p>
      </div>
    );
  }

  const errors = validate(form);
  const invalid = Object.keys(errors).length > 0;
  const shownErrors = touched ? errors : {};
  const initial = toForm(saved);
  const dirty = (Object.keys(form) as (keyof Form)[]).some(k => form[k].trim() !== initial[k]);
  const feeChanged = num(form.serviceFeePercent) !== Number(saved.serviceFeePercent);
  const taxChanged = num(form.taxPercent) !== Number(saved.taxPercent);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [k]: e.target.value });
    setServerError(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid) {
      // Ô lỗi có thể nằm dưới màn hình: báo rõ và cuộn tới ô đầu tiên
      toast.error(`Chưa lưu: ${Object.values(errors)[0]}`);
      const first = Object.keys(errors)[0];
      document.querySelector<HTMLInputElement>(`[data-field="${first}"]`)?.focus();
      return;
    }
    if (feeChanged || taxChanged) {
      const parts = [
        feeChanged && `phí dịch vụ ${pct(Number(saved.serviceFeePercent))} → ${pct(num(form.serviceFeePercent))}`,
        taxChanged && `thuế ${pct(Number(saved.taxPercent))} → ${pct(num(form.taxPercent))}`,
      ].filter(Boolean).join(", ");
      const ok = await confirmDialog({
        title: "Đổi phí và thuế?",
        message: `Bạn đang đổi ${parts}.\n\nMức mới chỉ áp dụng cho đơn mới. Đơn đã đặt giữ nguyên số tiền.`,
        confirmText: "Lưu mức mới",
      });
      if (!ok) return;
    }
    setSaving(true);
    setServerError(null);
    try {
      const next = await AdminService.updateSettings({
        serviceFeePercent: num(form.serviceFeePercent),
        taxPercent: num(form.taxPercent),
        paymentHoldMinutes: num(form.paymentHoldMinutes),
        supportEmail: form.supportEmail.trim(),
        supportPhone: form.supportPhone.trim(),
      });
      invalidatePublicSettings();
      setSaved(next);
      setForm(toForm(next));
      setTouched(false);
      toast.success("Đã lưu cấu hình");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Không lưu được cấu hình";
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const input = (bad?: string, withSuffix = false) =>
    `w-full px-4 py-2.5 bg-white border ${bad ? "border-rose-300" : "border-slate-200"} ${withSuffix ? "rounded-l-xl" : "rounded-xl"} text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none`;

  return (
    <div className="space-y-6">
      <PageHeader title="Cấu hình" subtitle="Phí, thuế, thời gian giữ phòng và liên hệ hỗ trợ cho toàn bộ StayMaster." />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 items-start">
        <form onSubmit={save} noValidate className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-6">
          <div className="space-y-5">
            <h2 className="font-black text-slate-900">Tiền và đơn đặt phòng</h2>
            <Field label="Phí dịch vụ" suffix="%" error={shownErrors.serviceFeePercent}
              help="Khách trả thêm khoản này trên tiền phòng; StayMaster giữ lại, chủ nhà không bị trừ.">
              <input type="number" inputMode="decimal" step="0.1" min={0} max={50} value={form.serviceFeePercent}
                onChange={set("serviceFeePercent")} className={input(shownErrors.serviceFeePercent, true)} aria-label="Phí dịch vụ (%)" data-field="serviceFeePercent" />
            </Field>
            <Field label="Thuế" suffix="%" error={shownErrors.taxPercent}
              help="Tính trên tiền phòng, cộng vào số khách trả và chuyển cho chủ nhà cùng tiền phòng.">
              <input type="number" inputMode="decimal" step="0.1" min={0} max={30} value={form.taxPercent}
                onChange={set("taxPercent")} className={input(shownErrors.taxPercent, true)} aria-label="Thuế (%)" data-field="taxPercent" />
            </Field>
            <Field label="Thời gian giữ phòng cho đơn chưa thanh toán" suffix="phút" error={shownErrors.paymentHoldMinutes}
              help="Trong khoảng này phòng được giữ cho khách chuyển khoản; quá giờ đơn tự huỷ để người khác đặt được.">
              <input type="number" inputMode="numeric" step={1} min={5} max={1440} value={form.paymentHoldMinutes}
                onChange={set("paymentHoldMinutes")} className={input(shownErrors.paymentHoldMinutes, true)} aria-label="Thời gian giữ phòng (phút)" data-field="paymentHoldMinutes" />
            </Field>
          </div>

          <div className="space-y-5 pt-5 border-t border-slate-100">
            <h2 className="font-black text-slate-900">Liên hệ hỗ trợ</h2>
            <Field label="Email hỗ trợ" error={shownErrors.supportEmail}
              help="Khách và chủ nhà thấy địa chỉ này khi cần liên hệ StayMaster.">
              <input type="email" value={form.supportEmail} onChange={set("supportEmail")} className={input(shownErrors.supportEmail)}
                placeholder="vd: hotro@tenmien.vn" aria-label="Email hỗ trợ" data-field="supportEmail" />
            </Field>
            <Field label="Số điện thoại hỗ trợ" error={shownErrors.supportPhone}
              help="Số hotline hiện cho khách và chủ nhà, ví dụ 1900 1234.">
              <input type="tel" value={form.supportPhone} onChange={set("supportPhone")} className={input(shownErrors.supportPhone)}
                placeholder="vd: 0912 345 678" aria-label="Số điện thoại hỗ trợ" data-field="supportPhone" />
            </Field>
          </div>

          {serverError && (
            <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>{serverError}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-2">
            <button type="button" disabled={!dirty || saving}
              onClick={() => { setForm(initial); setTouched(false); setServerError(null); }}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
              Bỏ thay đổi
            </button>
            <button type="submit" disabled={!dirty || saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-40">
              {saving && <Spinner />}
              Lưu cấu hình
            </button>
          </div>
        </form>

        <div className="space-y-4 lg:sticky lg:top-20">
          <Example feePercent={num(form.serviceFeePercent)} taxPercent={num(form.taxPercent)} />
          <p className="text-xs text-slate-500 px-1">
            Phí và thuế mới chỉ áp dụng cho đơn đặt sau khi lưu. Đơn đã đặt trước đó giữ nguyên số tiền.
          </p>
        </div>
      </div>
    </div>
  );
}
