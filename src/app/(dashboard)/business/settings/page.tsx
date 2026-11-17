"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "@/lib/api-client";
import { UserService } from "@/services/user.service";
import { PartnerService } from "@/services/partner.service";
import { useAuth } from "@/hooks/useAuth";
import { BankAccount, UpdateProfileRequest } from "@/types/api";

type TabType = 'personal' | 'business' | 'bank';

export default function BusinessSettings() {
  const { updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('personal');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Personal Info State
  const [personalForm, setPersonalForm] = useState<UpdateProfileRequest>({
    fullName: "",
    phone: "",
    cccd: "",
    address: "",
    avatar: ""
  });

  // Business Info State
  const [businessForm, setBusinessForm] = useState({
    businessName: "",
    businessType: "",
    address: "",
    description: ""
  });

  // Bank Info State
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showBankForm, setShowBankForm] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: "",
    accountNumber: "",
    accountHolder: "",
    isPrimary: false
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch User Profile
      const userData = await UserService.getProfile();
      if (userData) {
        setPersonalForm({
          fullName: userData.fullName || "",
          phone: userData.phone || "",
          cccd: userData.cccd || "",
          address: userData.address || "",
          avatar: userData.avatar || ""
        });
      }

      // Fetch Partner Profile
      const partnerData = await PartnerService.getPartnerProfile();
      if (partnerData) {
        setBusinessForm({
          businessName: partnerData.businessName || "",
          businessType: partnerData.businessType || "",
          address: partnerData.address || "",
          description: partnerData.description || ""
        });
      }

      // Fetch Bank Accounts
      const banks = await PartnerService.getBankAccounts();
      setBankAccounts(banks || []);

    } catch (error) {
      console.error("Failed to load settings data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handlePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await UserService.updateProfile(personalForm);
      alert("Đã cập nhật hồ sơ cá nhân!");
      updateProfile({ fullName: personalForm.fullName, avatar: personalForm.avatar });
    } catch (error) {
      alert(errorMessage(error, "Cập nhật thất bại"));
    } finally {
      setSaving(false);
    }
  };

  const handleBusinessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await PartnerService.updatePartnerProfile(businessForm);
      alert("Đã cập nhật thông tin kinh doanh!");
    } catch (error) {
      alert(errorMessage(error, "Cập nhật thất bại"));
    } finally {
      setSaving(false);
    }
  };

  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await PartnerService.saveBankAccount(bankForm);
      alert("Đã lưu tài khoản ngân hàng!");
      setShowBankForm(false);
      setBankForm({ bankName: "", accountNumber: "", accountHolder: "", isPrimary: false });
      const banks = await PartnerService.getBankAccounts();
      setBankAccounts(banks || []);
    } catch (error) {
      alert(errorMessage(error, "Lưu thất bại"));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBank = async (id: number) => {
    if (!confirm("Xóa tài khoản ngân hàng này?")) return;
    try {
      await PartnerService.deleteBankAccount(id);
      setBankAccounts(bankAccounts.filter(p => p.id !== id));
    } catch {
      alert("Xóa thất bại");
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
    </div>
  );

  return (
    <>
      <div className="mb-8">
        <h1 className="text-4xl font-black tracking-tight mb-2">Cài đặt</h1>
        <p className="text-slate-500  text-lg">Quản lý tài khoản, thông tin kinh doanh và tài khoản nhận tiền.</p>
      </div>

      <div className="flex gap-4 mb-8 border-b border-slate-200 ">
        <button 
          onClick={() => setActiveTab('personal')}
          className={`pb-4 px-2 font-bold text-sm transition-all relative ${activeTab === 'personal' ? 'text-primary' : 'text-slate-400'}`}
        >
          Hồ sơ cá nhân
          {activeTab === 'personal' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full"></div>}
        </button>
        <button 
          onClick={() => setActiveTab('business')}
          className={`pb-4 px-2 font-bold text-sm transition-all relative ${activeTab === 'business' ? 'text-primary' : 'text-slate-400'}`}
        >
          Thông tin kinh doanh
          {activeTab === 'business' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full"></div>}
        </button>
        <button 
          onClick={() => setActiveTab('bank')}
          className={`pb-4 px-2 font-bold text-sm transition-all relative ${activeTab === 'bank' ? 'text-primary' : 'text-slate-400'}`}
        >
          Tài khoản ngân hàng
          {activeTab === 'bank' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full"></div>}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-1 gap-8 max-w-4xl">
        {activeTab === 'personal' && (
          <section className="bg-white  rounded-xl border border-slate-200  p-8 shadow-sm">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">person</span>
              Thông tin cá nhân
            </h2>
            <form onSubmit={handlePersonalSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold mb-2">Họ và tên</label>
                  <input required className="w-full rounded-xl border-slate-200   px-4 py-3" value={personalForm.fullName} onChange={e => setPersonalForm({...personalForm, fullName: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-2">Số điện thoại</label>
                  <input className="w-full rounded-xl border-slate-200   px-4 py-3" value={personalForm.phone} onChange={e => setPersonalForm({...personalForm, phone: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-2">Số CCCD</label>
                  <input className="w-full rounded-xl border-slate-200   px-4 py-3" value={personalForm.cccd} onChange={e => setPersonalForm({...personalForm, cccd: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-2">Link ảnh đại diện</label>
                  <input className="w-full rounded-xl border-slate-200   px-4 py-3" value={personalForm.avatar} onChange={e => setPersonalForm({...personalForm, avatar: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold mb-2">Địa chỉ</label>
                <textarea rows={2} className="w-full rounded-xl border-slate-200   px-4 py-3 shadow-inner" value={personalForm.address} onChange={e => setPersonalForm({...personalForm, address: e.target.value})} />
              </div>
              <div className="flex justify-end pt-4">
                <button type="submit" disabled={saving} className="bg-primary text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all">
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'business' && (
          <section className="bg-white  rounded-xl border border-slate-200  p-8 shadow-sm">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">business</span>
              Thông tin kinh doanh
            </h2>
            <form onSubmit={handleBusinessSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold mb-2">Tên kinh doanh</label>
                  <input required className="w-full rounded-xl border-slate-200   px-4 py-3" value={businessForm.businessName} onChange={e => setBusinessForm({...businessForm, businessName: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-2">Loại hình kinh doanh</label>
                  <select className="w-full rounded-xl border-slate-200   px-4 py-3" value={businessForm.businessType} onChange={e => setBusinessForm({...businessForm, businessType: e.target.value})}>
                    <option value="">Chọn loại hình</option>
                    <option value="Personal">Cá nhân</option>
                    <option value="Company">Công ty / Doanh nghiệp</option>
                    <option value="Chain">Chuỗi khách sạn</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold mb-2">Địa chỉ kinh doanh</label>
                <input className="w-full rounded-xl border-slate-200   px-4 py-3" value={businessForm.address} onChange={e => setBusinessForm({...businessForm, address: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-bold mb-2">Giới thiệu</label>
                <textarea rows={3} className="w-full rounded-xl border-slate-200   px-4 py-3" placeholder="Mô tả ngắn về dịch vụ của bạn..." value={businessForm.description} onChange={e => setBusinessForm({...businessForm, description: e.target.value})} />
              </div>
              <div className="flex justify-end pt-4">
                <button type="submit" disabled={saving} className="bg-primary text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all">
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'bank' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">account_balance</span>
                Tài khoản nhận tiền
              </h2>
              {bankAccounts.length < 3 && !showBankForm && (
                <button onClick={() => setShowBankForm(true)} className="flex items-center gap-2 text-primary font-bold text-sm bg-primary/5 px-4 py-2 rounded-lg hover:bg-primary/10 transition-colors">
                  <span className="material-symbols-outlined text-sm">add</span> Thêm tài khoản
                </button>
              )}
            </div>

            {showBankForm && (
              <section className="bg-slate-50  rounded-xl border border-dashed border-primary/30 p-6">
                <div className="flex items-center justify-between mb-4">
                   <h3 className="font-bold">Thêm tài khoản ngân hàng</h3>
                   <button onClick={() => setShowBankForm(false)} className="text-slate-400 hover:text-red-500 transition-colors">
                     <span className="material-symbols-outlined">close</span>
                   </button>
                </div>
                <form onSubmit={handleBankSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1 uppercase tracking-wider text-slate-500">Ngân hàng</label>
                      <input required placeholder="VD: Vietcombank" className="w-full rounded-lg border-slate-200   px-4 py-2" value={bankForm.bankName} onChange={e => setBankForm({...bankForm, bankName: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1 uppercase tracking-wider text-slate-500">Số tài khoản</label>
                      <input required placeholder="0123XXXXXXXX" className="w-full rounded-lg border-slate-200   px-4 py-2" value={bankForm.accountNumber} onChange={e => setBankForm({...bankForm, accountNumber: e.target.value})} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1 uppercase tracking-wider text-slate-500">Tên chủ tài khoản (viết không dấu)</label>
                    <input required placeholder="NGUYEN VAN A" className="w-full rounded-lg border-slate-200   px-4 py-2" value={bankForm.accountHolder} onChange={e => setBankForm({...bankForm, accountHolder: e.target.value.toUpperCase()})} />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="isPrimary" className="rounded text-primary focus:ring-primary h-4 w-4" checked={bankForm.isPrimary} onChange={e => setBankForm({...bankForm, isPrimary: e.target.checked})} />
                    <label htmlFor="isPrimary" className="text-sm font-medium">Đặt làm tài khoản nhận tiền mặc định</label>
                  </div>
                  <button type="submit" disabled={saving} className="w-full bg-primary text-white py-3 rounded-lg font-bold">
                    {saving ? 'Đang lưu...' : 'Lưu tài khoản'}
                  </button>
                </form>
              </section>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bankAccounts.map((acc) => (
                <div key={acc.id} className={`p-6 rounded-xl border transition-all relative ${acc.isPrimary ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-slate-200  bg-white  shadow-sm'}`}>
                  {acc.isPrimary && (
                    <div className="absolute top-4 right-4 bg-primary text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded">Mặc định</div>
                  )}
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 rounded-full bg-slate-100  flex items-center justify-center text-primary">
                      <span className="material-symbols-outlined text-2xl">account_balance_wallet</span>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900  leading-none mb-1">{acc.bankName}</p>
                      <p className="text-xs text-slate-500 font-medium">{acc.accountHolder}</p>
                    </div>
                  </div>
                  <p className="text-lg font-mono tracking-widest text-slate-700  mb-4">{acc.accountNumber}</p>
                  <div className="flex justify-end">
                    <button onClick={() => handleDeleteBank(acc.id)} className="text-xs text-red-500 font-bold hover:underline">Xóa</button>
                  </div>
                </div>
              ))}
              
              {bankAccounts.length === 0 && !showBankForm && (
                <div className="col-span-full py-12 text-center bg-slate-50  rounded-2xl border-2 border-dashed border-slate-200 ">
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

