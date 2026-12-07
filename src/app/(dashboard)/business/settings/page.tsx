"use client";
/* eslint-disable @next/next/no-img-element -- ảnh đại diện lấy từ máy chủ API, next/image chưa được cấu hình cho host này */

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { getImageUrl } from "@/lib/image-utils";
import { confirmDialog } from "@/components/ui/dialog";
import { UserService } from "@/services/user.service";
import { PartnerService } from "@/services/partner.service";
import { UploadService } from "@/services/upload.service";
import { useAuth } from "@/hooks/useAuth";
import type { BankAccount, UpdateProfileRequest } from "@/types/api";

type TabType = "personal" | "business" | "bank";
const TABS: { id: TabType; label: string; icon: string }[] = [
  { id: "personal", label: "Hồ sơ cá nhân", icon: "person" },
  { id: "business", label: "Thông tin kinh doanh", icon: "business" },
  { id: "bank", label: "Tài khoản ngân hàng", icon: "account_balance" },
];

const inputCls =
  "w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none";
const labelCls = "block text-sm font-bold text-slate-700 mb-1.5";
const MAX_AVATAR = 5 * 1024 * 1024;

const errText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);


/** "Nguyễn Thu Hà" → "NGUYEN THU HA" (tên chủ tài khoản ngân hàng không có dấu) */
const withoutAccents = (v: string) =>
  v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/\s+/g, " ").trim().toUpperCase();
export default function BusinessSettingsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <BusinessSettings />
    </Suspense>
  );
}

function Spinner() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function BusinessSettings() {
  const router = useRouter();
  const tabParam = useSearchParams().get("tab");
  const activeTab: TabType = TABS.some(t => t.id === tabParam) ? (tabParam as TabType) : "personal";
  const { updateProfile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<TabType | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);

  const [personalForm, setPersonalForm] = useState<UpdateProfileRequest>({ fullName: "", phone: "", cccd: "", address: "", avatar: "" });
  const [email, setEmail] = useState("");
  const [businessForm, setBusinessForm] = useState({ businessName: "", businessType: "", address: "", description: "" });
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showBankForm, setShowBankForm] = useState(false);
  const [bankForm, setBankForm] = useState({ bankName: "", accountNumber: "", accountHolder: "", isPrimary: false });

  const loadBanks = useCallback(async () => {
    setBankAccounts((await PartnerService.getBankAccounts()) ?? []);
  }, []);

  useEffect(() => {
    Promise.allSettled([UserService.getProfile(), PartnerService.getPartnerProfile(), loadBanks()])
      .then(([user, partner, banks]) => {
        if (user.status === "fulfilled" && user.value) {
          const u = user.value;
          setEmail(u.email ?? "");
          setPersonalForm({ fullName: u.fullName || "", phone: u.phone || "", cccd: u.cccd || "", address: u.address || "", avatar: u.avatar || "" });
        }
        if (partner.status === "fulfilled" && partner.value) {
          const p = partner.value;
          setBusinessForm({ businessName: p.businessName || "", businessType: p.businessType || "", address: p.address || "", description: p.description || "" });
        }
        const failed = [user, partner, banks].find(r => r.status === "rejected") as PromiseRejectedResult | undefined;
        if (failed) toast.error(errText(failed.reason, "Không tải được một phần thông tin cài đặt"));
      })
      .finally(() => setLoading(false));
  }, [loadBanks]);

  const setTab = (t: TabType) => router.replace(t === "personal" ? "/business/settings" : `/business/settings?tab=${t}`, { scroll: false });

  const uploadAvatar = async (file: File | undefined) => {
    if (avatarInput.current) avatarInput.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Chỉ chọn file ảnh");
    if (file.size > MAX_AVATAR) return void toast.error("Ảnh tối đa 5 MB");
    setUploadingAvatar(true);
    try {
      const { url } = await UploadService.uploadImage(file);
      setPersonalForm(f => ({ ...f, avatar: url }));
      toast.success("Đã tải ảnh lên. Bấm “Lưu thay đổi” để dùng ảnh này.");
    } catch (err) {
      toast.error(errText(err, "Không tải được ảnh"));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving("personal");
    try {
      await UserService.updateProfile(personalForm);
      updateProfile({ fullName: personalForm.fullName, avatar: personalForm.avatar });
      toast.success("Đã lưu hồ sơ cá nhân");
    } catch (err) {
      toast.error(errText(err, "Lưu thất bại, vui lòng thử lại"));
    } finally {
      setSaving(null);
    }
  };

  const handleBusinessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving("business");
    try {
      await PartnerService.updatePartnerProfile(businessForm);
      toast.success("Đã lưu thông tin kinh doanh");
    } catch (err) {
      toast.error(errText(err, "Lưu thất bại, vui lòng thử lại"));
    } finally {
      setSaving(null);
    }
  };

  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving("bank");
    try {
      await PartnerService.saveBankAccount({ ...bankForm, accountNumber: bankForm.accountNumber.replace(/\s/g, "") });
      toast.success("Đã lưu tài khoản ngân hàng");
      setShowBankForm(false);
      setBankForm({ bankName: "", accountNumber: "", accountHolder: "", isPrimary: false });
      await loadBanks();
    } catch (err) {
      toast.error(errText(err, "Lưu tài khoản thất bại"));
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteBank = async (acc: BankAccount) => {
    const ok = await confirmDialog({
      title: "Xoá tài khoản ngân hàng?",
      message: `${acc.bankName} · ${acc.accountNumber} (${acc.accountHolder})`,
      confirmText: "Xoá",
      danger: true,
    });
    if (!ok) return;
    try {
      await PartnerService.deleteBankAccount(acc.id);
      setBankAccounts(list => list.filter(p => p.id !== acc.id));
      toast.success("Đã xoá tài khoản");
    } catch (err) {
      toast.error(errText(err, "Xoá thất bại"));
    }
  };

  if (loading) return <Spinner />;

  const avatarUrl = getImageUrl(personalForm.avatar);

  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Cài đặt</h1>
        <p className="text-slate-500 mt-1">Hồ sơ của bạn, thông tin kinh doanh và tài khoản nhận tiền.</p>
      </div>

      <div className="flex gap-1 sm:gap-4 mb-8 border-b border-slate-200 overflow-x-auto" role="tablist">
        {TABS.map(t => (
          <button
            key={t.id}
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setTab(t.id)}
            className={`pb-3 px-2 font-bold text-sm whitespace-nowrap relative flex items-center gap-1.5 ${activeTab === t.id ? "text-primary" : "text-slate-400 hover:text-slate-600"}`}
          >
            <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
            {t.label}
            {activeTab === t.id && <span className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
          </button>
        ))}
      </div>

      <div className="max-w-4xl">
        {activeTab === "personal" && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm">
            <form onSubmit={handlePersonalSubmit} className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="h-20 w-20 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-400 shrink-0">
                  {avatarUrl ? <img src={avatarUrl} alt="Ảnh đại diện" className="h-full w-full object-cover" /> : <span className="material-symbols-outlined text-4xl">person</span>}
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={uploadingAvatar} onClick={() => avatarInput.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:border-primary hover:text-primary disabled:opacity-60">
                      <span className={`material-symbols-outlined text-[18px] ${uploadingAvatar ? "animate-spin" : ""}`}>{uploadingAvatar ? "progress_activity" : "upload"}</span>
                      {uploadingAvatar ? "Đang tải..." : "Đổi ảnh đại diện"}
                    </button>
                    {personalForm.avatar && (
                      <button type="button" onClick={() => setPersonalForm(f => ({ ...f, avatar: "" }))}
                        className="px-3 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-red-600">
                        Bỏ ảnh
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">JPG, PNG hoặc WEBP, tối đa 5 MB.</p>
                  <input ref={avatarInput} type="file" accept="image/*" hidden onChange={e => uploadAvatar(e.target.files?.[0])} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block">
                  <span className={labelCls}>Họ và tên</span>
                  <input required className={inputCls} value={personalForm.fullName} onChange={e => setPersonalForm({ ...personalForm, fullName: e.target.value })} />
                </label>
                <label className="block">
                  <span className={labelCls}>Email đăng nhập</span>
                  <input disabled className={`${inputCls} opacity-70`} value={email} />
                </label>
                <label className="block">
                  <span className={labelCls}>Số điện thoại</span>
                  <input type="tel" className={inputCls} value={personalForm.phone} onChange={e => setPersonalForm({ ...personalForm, phone: e.target.value })} placeholder="09xx xxx xxx" />
                  <span className="block text-xs text-slate-500 mt-1">Khách đã thanh toán thấy số này để liên hệ khi đến.</span>
                </label>
                <label className="block">
                  <span className={labelCls}>Số CCCD</span>
                  <input className={inputCls} inputMode="numeric" value={personalForm.cccd} onChange={e => setPersonalForm({ ...personalForm, cccd: e.target.value })} />
                </label>
              </div>
              <label className="block">
                <span className={labelCls}>Địa chỉ</span>
                <textarea rows={2} className={inputCls} value={personalForm.address} onChange={e => setPersonalForm({ ...personalForm, address: e.target.value })} />
              </label>
              <div className="flex justify-end pt-2">
                <button type="submit" disabled={saving === "personal" || uploadingAvatar}
                  className="bg-primary text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 disabled:opacity-60">
                  {saving === "personal" ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === "business" && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm">
            <p className="text-sm text-slate-500 mb-6">
              Thông tin pháp lý của bạn với StayMaster. Địa chỉ, bản đồ và giờ nhận phòng của cơ sở sửa ở mục{" "}
              <Link href="/business/listings?edit=property" className="font-bold text-primary hover:underline">Cơ sở &amp; phòng</Link>.
            </p>
            <form onSubmit={handleBusinessSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block">
                  <span className={labelCls}>Tên kinh doanh</span>
                  <input required className={inputCls} value={businessForm.businessName} onChange={e => setBusinessForm({ ...businessForm, businessName: e.target.value })} />
                </label>
                <label className="block">
                  <span className={labelCls}>Loại hình kinh doanh</span>
                  <select className={inputCls} value={businessForm.businessType} onChange={e => setBusinessForm({ ...businessForm, businessType: e.target.value })}>
                    <option value="">Chọn loại hình</option>
                    <option value="Personal">Cá nhân</option>
                    <option value="Company">Công ty / Doanh nghiệp</option>
                    <option value="Chain">Chuỗi khách sạn</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className={labelCls}>Địa chỉ kinh doanh</span>
                <input className={inputCls} value={businessForm.address} onChange={e => setBusinessForm({ ...businessForm, address: e.target.value })} />
              </label>
              <label className="block">
                <span className={labelCls}>Giới thiệu</span>
                <textarea rows={3} className={inputCls} placeholder="Mô tả ngắn về dịch vụ của bạn..." value={businessForm.description}
                  onChange={e => setBusinessForm({ ...businessForm, description: e.target.value })} />
              </label>
              <div className="flex justify-end pt-2">
                <button type="submit" disabled={saving === "business"}
                  className="bg-primary text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 disabled:opacity-60">
                  {saving === "business" ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === "bank" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Tài khoản nhận tiền</h2>
                <p className="text-sm text-slate-500">Tối đa 3 tài khoản. Tài khoản mặc định được chọn sẵn khi bạn rút tiền.</p>
              </div>
              {bankAccounts.length < 3 && !showBankForm && (
                <button onClick={() => setShowBankForm(true)}
                  className="flex items-center gap-2 text-primary font-bold text-sm bg-primary/5 px-4 py-2 rounded-xl hover:bg-primary/10">
                  <span className="material-symbols-outlined text-[18px]">add</span> Thêm tài khoản
                </button>
              )}
            </div>

            {showBankForm && (
              <section className="bg-slate-50 rounded-2xl border border-dashed border-primary/30 p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold">Thêm tài khoản ngân hàng</h3>
                  <button onClick={() => setShowBankForm(false)} className="text-slate-400 hover:text-red-500" aria-label="Đóng">
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>
                <form onSubmit={handleBankSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block">
                      <span className={labelCls}>Ngân hàng</span>
                      <input required placeholder="VD: Vietcombank" className={inputCls} value={bankForm.bankName} onChange={e => setBankForm({ ...bankForm, bankName: e.target.value })} />
                    </label>
                    <label className="block">
                      <span className={labelCls}>Số tài khoản</span>
                      <input required inputMode="numeric" placeholder="0123456789" className={inputCls} value={bankForm.accountNumber}
                        onChange={e => setBankForm({ ...bankForm, accountNumber: e.target.value })} />
                    </label>
                  </div>
                  <label className="block">
                    <span className={labelCls}>Tên chủ tài khoản (như trên thẻ, tự bỏ dấu)</span>
                    <input required placeholder="NGUYEN VAN A" className={inputCls} value={bankForm.accountHolder}
                      onChange={e => setBankForm({ ...bankForm, accountHolder: e.target.value.toUpperCase() })}
                      onBlur={e => setBankForm({ ...bankForm, accountHolder: withoutAccents(e.target.value) })} />
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" className="rounded text-primary focus:ring-primary h-4 w-4" checked={bankForm.isPrimary}
                      onChange={e => setBankForm({ ...bankForm, isPrimary: e.target.checked })} />
                    Đặt làm tài khoản nhận tiền mặc định
                  </label>
                  <button type="submit" disabled={saving === "bank"} className="w-full bg-primary text-white py-3 rounded-xl font-bold disabled:opacity-60">
                    {saving === "bank" ? "Đang lưu..." : "Lưu tài khoản"}
                  </button>
                </form>
              </section>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bankAccounts.map(acc => (
                <div key={acc.id} className={`p-5 sm:p-6 rounded-2xl border relative ${acc.isPrimary ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-slate-200 bg-white shadow-sm"}`}>
                  {acc.isPrimary && (
                    <span className="absolute top-4 right-4 bg-primary text-white text-xs font-bold px-2 py-0.5 rounded-md">Mặc định</span>
                  )}
                  <div className="flex items-center gap-4 mb-4 pr-20">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-primary shrink-0">
                      <span className="material-symbols-outlined text-2xl">account_balance_wallet</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 leading-tight truncate">{acc.bankName}</p>
                      <p className="text-xs text-slate-500 font-medium truncate">{acc.accountHolder}</p>
                    </div>
                  </div>
                  <p className="text-lg font-mono tracking-wider text-slate-700 mb-4 break-all">{acc.accountNumber}</p>
                  <div className="flex justify-end">
                    <button onClick={() => handleDeleteBank(acc)} className="text-sm text-red-500 font-bold hover:underline">Xoá</button>
                  </div>
                </div>
              ))}

              {bankAccounts.length === 0 && !showBankForm && (
                <div className="col-span-full py-12 px-6 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                  <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">payments</span>
                  <p className="text-slate-500">Chưa có tài khoản ngân hàng. Thêm tài khoản để nhận tiền khi rút.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
