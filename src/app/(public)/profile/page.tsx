"use client";

import { useCallback, useEffect, useState } from "react";
import { getImageUrl } from "@/lib/image-utils";
import { roleLabel } from "@/lib/roles";
import { errorMessage } from "@/lib/api-client";
import { UserService } from "@/services/user.service";
import { useAuth } from "@/hooks/useAuth";
import { UpdateProfileRequest, ChangePasswordRequest } from "@/types/api";
import { AuthService } from "@/services/auth.service";


export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<UpdateProfileRequest>({
    fullName: "",
    phone: "",
    cccd: "",
    address: "",
    avatar: ""
  });
  const [passFormData, setPassFormData] = useState<ChangePasswordRequest>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });


  const loadProfile = useCallback(async () => {
    try {
      const data = await UserService.getProfile();
      if (data) {
        const fullName = data.fullName || "";
        const avatar = data.avatar || "";
        const phone = data.phone || "";
        const cccd = data.cccd || "";
        const address = data.address || "";

        setFormData({
          fullName,
          phone,
          cccd,
          address,
          avatar
        });

        // Update auth context with normalized data
        // Only update if we have a value, to avoid wiping a working avatar from login
        updateProfile({
          fullName,
          ...(avatar ? { avatar } : {})
        });
      }
    } catch (error) {
      console.error("Failed to load profile:", error);
    } finally {
      setLoading(false);
    }
  }, [updateProfile]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await UserService.updateProfile(formData);
      alert("Đã cập nhật hồ sơ.");
      loadProfile();
    } catch (error) {
      alert(errorMessage(error, "Không cập nhật được hồ sơ"));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passFormData.newPassword !== passFormData.confirmPassword) {
      alert("Mật khẩu mới nhập lại không khớp.");
      return;
    }

    setSaving(true);
    try {
      await AuthService.changePassword(passFormData);
      alert("Đã đổi mật khẩu.");
      setPassFormData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
    } catch (error) {
      alert(errorMessage(error, "Không đổi được mật khẩu"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20 text-slate-500">Đang tải hồ sơ...</div>;
  }

  if (!user) {
    return <div className="flex justify-center p-20 flex-col items-center gap-4">
      <span className="material-symbols-outlined text-4xl text-slate-300">account_circle</span>
      <p className="text-slate-500 font-medium">Vui lòng đăng nhập để xem hồ sơ.</p>
      <a href="/login" className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-all font-bold">Đăng nhập</a>
    </div>;
  }

  return (
    <main className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="h-32 bg-gradient-to-r from-primary to-blue-600 relative">
            <div className="absolute -bottom-12 left-8 h-24 w-24 bg-white rounded-full border-4 border-white overflow-hidden flex justify-center items-center font-bold text-3xl">
              {user.avatar ?
                <img src={getImageUrl(user.avatar) ?? undefined} alt="Ảnh đại diện" className="w-full h-full object-cover" /> :
                (user.fullName || "?").charAt(0).toUpperCase()}
            </div>
          </div>

          <div className="pt-16 pb-8 px-8">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">{user.fullName}</h1>
                <p className="text-slate-500">{user.email}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide
                ${user.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                  user.role === 'partner' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                {roleLabel(user.role)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h2 className="text-xl font-bold mb-6 text-slate-900">Chỉnh sửa hồ sơ</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Họ và tên</label>
                <input
                  required
                  type="text"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Số điện thoại</label>
                <input
                  type="tel"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Số CCCD</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  value={formData.cccd || ''}
                  onChange={(e) => setFormData({ ...formData, cccd: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Đường dẫn ảnh đại diện</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  value={formData.avatar || ''}
                  onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Địa chỉ</label>
              <textarea
                rows={3}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              ></textarea>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <span className="material-symbols-outlined animate-spin text-sm">sync</span>}
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>

        {/* Change Password Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
              <span className="material-symbols-outlined">security</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">Bảo mật và mật khẩu</h2>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Mật khẩu hiện tại</label>
              <input
                required
                type="password"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                value={passFormData.currentPassword}
                onChange={(e) => setPassFormData({ ...passFormData, currentPassword: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Mật khẩu mới</label>
                <input
                  required
                  type="password"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  value={passFormData.newPassword}
                  onChange={(e) => setPassFormData({ ...passFormData, newPassword: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Nhập lại mật khẩu mới</label>
                <input
                  required
                  type="password"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  value={passFormData.confirmPassword}
                  onChange={(e) => setPassFormData({ ...passFormData, confirmPassword: e.target.value })}
                />
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <span className="material-symbols-outlined animate-spin text-sm">sync</span>}
                {saving ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
