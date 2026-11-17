"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ApiError } from "@/lib/api-client";
import { UserService } from "@/services/user.service";
import type { UserProfile } from "@/types/api";
import { useAuth } from "@/hooks/useAuth";
import { normalizeText } from "@/lib/text";
import { formatDate, formatRelative } from "@/lib/format";
import { confirmDialog, promptDialog } from "@/components/ui/dialog";
import { Avatar, FilterTabs, PageHeader, Pagination, SearchBox, Spinner, TableMessage } from "@/components/admin/AdminUi";

const PAGE_SIZE = 20;

type RoleFilter = "all" | "customer" | "partner" | "admin";
type StatusFilter = "all" | "active" | "locked";

const ROLE_LABEL: Record<string, string> = { admin: "Quản trị", partner: "Chủ nhà", customer: "Khách" };
const ROLE_CLASS: Record<string, string> = {
  admin: "bg-purple-100 text-purple-800",
  partner: "bg-blue-100 text-blue-800",
  customer: "bg-slate-100 text-slate-700",
};

const isLocked = (u: UserProfile) => u.status?.toLowerCase() === "locked";
const roleOf = (u: UserProfile) => u.role?.toLowerCase() ?? "customer";

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<UserProfile[] | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [tempPass, setTempPass] = useState<{ name: string; phone?: string; password: string } | null>(null);

  const reload = () =>
    UserService.getAllUsers()
      .then(data => setUsers(data ?? []))
      .catch(err => {
        toast.error(err instanceof ApiError ? err.message : "Không tải được danh sách người dùng");
        setUsers(u => u ?? []);
      });

  useEffect(() => {
    let alive = true;
    UserService.getAllUsers()
      .then(data => { if (alive) setUsers(data ?? []); })
      .catch(err => {
        if (!alive) return;
        toast.error(err instanceof ApiError ? err.message : "Không tải được danh sách người dùng");
        setUsers([]);
      });
    return () => { alive = false; };
  }, []);

  const byRole = useMemo(() => {
    const q = normalizeText(search);
    return (users ?? []).filter(u => {
      if (status === "active" && isLocked(u)) return false;
      if (status === "locked" && !isLocked(u)) return false;
      if (!q) return true;
      return [u.fullName, u.email, u.phone].some(v => normalizeText(v).includes(q));
    });
  }, [users, search, status]);

  const filtered = useMemo(() => byRole.filter(u => role === "all" || roleOf(u) === role), [byRole, role]);
  const countRole = (r: RoleFilter) => (r === "all" ? byRole.length : byRole.filter(u => roleOf(u) === r).length);
  const lockedCount = (users ?? []).filter(isLocked).length;

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const run = async (id: number, call: () => Promise<{ message?: string }>, fallback: string) => {
    setBusyId(id);
    try {
      const res = await call();
      toast.success(res?.message || fallback);
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Thao tác không thành công");
    } finally {
      setBusyId(null);
    }
  };

  const lock = async (u: UserProfile) => {
    const reason = await promptDialog({
      title: `Khoá tài khoản ${u.fullName}?`,
      message: "Người này sẽ không đăng nhập được nữa. Dữ liệu và lịch sử đơn vẫn được giữ, bạn có thể mở khoá bất cứ lúc nào.",
      label: "Lý do (không bắt buộc, chỉ lưu trong nhật ký)",
      placeholder: "Ví dụ: đặt phòng ảo nhiều lần",
      multiline: true,
      maxLength: 500,
      confirmText: "Khoá tài khoản",
      danger: true,
    });
    if (reason === null) return;
    await run(u.id, () => UserService.lockUser(u.id, reason || undefined), "Đã khoá tài khoản");
  };

  const unlock = async (u: UserProfile) => {
    const ok = await confirmDialog({
      title: `Mở khoá tài khoản ${u.fullName}?`,
      message: "Người này sẽ đăng nhập và đặt phòng lại được như bình thường.",
      confirmText: "Mở khoá",
    });
    if (!ok) return;
    await run(u.id, () => UserService.unlockUser(u.id), "Đã mở khoá tài khoản");
  };

  const resetPassword = async (u: UserProfile) => {
    const ok = await confirmDialog({
      title: `Cấp lại mật khẩu cho ${u.fullName}?`,
      message:
        "Dùng khi người dùng quên mật khẩu và đã liên hệ hỗ trợ. Hệ thống tạo một mật khẩu tạm, mật khẩu cũ không dùng được nữa.\n\n" +
        "Bạn báo mật khẩu tạm cho người dùng (gọi điện hoặc nhắn tin), họ đăng nhập rồi đổi mật khẩu mới trong Hồ sơ.",
      confirmText: "Cấp mật khẩu tạm",
    });
    if (!ok) return;
    setBusyId(u.id);
    try {
      const res = await UserService.resetPassword(u.id);
      setTempPass({ name: u.fullName, phone: u.phone || undefined, password: res.temporaryPassword });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không cấp lại được mật khẩu");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (u: UserProfile) => {
    const ok = await confirmDialog({
      title: `Xoá vĩnh viễn ${u.fullName}?`,
      message:
        "Thao tác này xoá tài khoản cùng dữ liệu liên quan và không khôi phục được.\n\n" +
        "Nếu chỉ muốn chặn người này, hãy dùng “Khoá” — lịch sử đơn và giao dịch vẫn được giữ.",
      confirmText: "Vẫn xoá",
      cancelText: "Không xoá",
      danger: true,
    });
    if (!ok) return;
    await run(u.id, () => UserService.deleteUser(u.id), "Đã xoá người dùng");
  };

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div className="space-y-6">
      <PageHeader title="Người dùng" subtitle="Khách, chủ nhà và quản trị viên đã đăng ký. Khoá tài khoản thay vì xoá để giữ lịch sử." />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 space-y-3">
        <SearchBox live placeholder="Tìm theo tên, email hoặc số điện thoại" onSearch={resetPage(setSearch)} />
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:justify-between">
          <FilterTabs<RoleFilter> label="Lọc theo vai trò" value={role} onChange={resetPage(setRole)} tabs={[
            { value: "all", label: "Tất cả", count: countRole("all") },
            { value: "customer", label: "Khách", count: countRole("customer") },
            { value: "partner", label: "Chủ nhà", count: countRole("partner") },
            { value: "admin", label: "Quản trị", count: countRole("admin") },
          ]} />
          <FilterTabs<StatusFilter> label="Lọc theo trạng thái" value={status} onChange={resetPage(setStatus)} tabs={[
            { value: "all", label: "Mọi trạng thái" },
            { value: "active", label: "Đang hoạt động" },
            { value: "locked", label: "Đã khoá", count: lockedCount },
          ]} />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                <th className="px-4 py-3">Người dùng</th>
                <th className="px-4 py-3">Liên hệ</th>
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Hoạt động cuối</th>
                <th className="px-4 py-3">Ngày tham gia</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users === null ? (
                <TableMessage colSpan={7}>Đang tải người dùng...</TableMessage>
              ) : shown.length === 0 ? (
                <TableMessage colSpan={7}>
                  {users.length === 0 ? "Chưa có người dùng." : "Không có ai khớp với bộ lọc."}
                </TableMessage>
              ) : (
                shown.map(u => {
                  const r = roleOf(u);
                  const locked = isLocked(u);
                  const isMe = me?.id === u.id;
                  const canLock = r !== "admin" && !isMe;
                  const busy = busyId === u.id;
                  return (
                    <tr key={u.id} className={`hover:bg-slate-50 transition-colors ${locked ? "bg-rose-50/40" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.fullName} src={u.avatar} />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">
                              {u.fullName}
                              {isMe && <span className="ml-1.5 text-xs font-bold text-primary">(bạn)</span>}
                            </p>
                            <p className="text-xs text-slate-500">ID {u.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 break-all">{u.email}</p>
                        <p className="text-xs text-slate-500">{u.phone || "Chưa có số điện thoại"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${ROLE_CLASS[r] ?? ROLE_CLASS.customer}`}>
                          {ROLE_LABEL[r] ?? u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {locked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                            <span className="material-symbols-outlined text-[14px]">lock</span>Đã khoá
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">
                            Đang hoạt động
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {u.lastActive ? formatRelative(u.lastActive) : <span className="text-slate-400">Chưa đăng nhập</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end items-center gap-1.5">
                          {busy && <Spinner className="size-4 text-slate-400" />}
                          {locked ? (
                            <button type="button" onClick={() => unlock(u)} disabled={busy}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                              <span className="material-symbols-outlined text-[16px]">lock_open</span>Mở khoá
                            </button>
                          ) : canLock ? (
                            <button type="button" onClick={() => lock(u)} disabled={busy}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                              <span className="material-symbols-outlined text-[16px]">lock</span>Khoá
                            </button>
                          ) : (
                            <button type="button" disabled
                              title={isMe ? "Bạn không thể khoá tài khoản của chính mình" : "Không thể khoá tài khoản quản trị viên"}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-400 cursor-not-allowed">
                              <span className="material-symbols-outlined text-[16px]">lock</span>Khoá
                            </button>
                          )}
                          {canLock && (
                            <button type="button" onClick={() => resetPassword(u)} disabled={busy}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-primary/5 disabled:opacity-50"
                              title="Cấp lại mật khẩu" aria-label={`Cấp lại mật khẩu cho ${u.fullName}`}>
                              <span className="material-symbols-outlined text-[20px]">key</span>
                            </button>
                          )}
                          {!isMe && (
                            <button type="button" onClick={() => remove(u)} disabled={busy}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                              title="Xoá vĩnh viễn" aria-label={`Xoá ${u.fullName}`}>
                              <span className="material-symbols-outlined text-[20px]">delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} onPage={setPage} unit="người dùng" />
      </div>

      {tempPass && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label="Mật khẩu tạm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="flex items-center gap-2 text-lg font-black text-slate-900">
              <span className="material-symbols-outlined text-emerald-600">key</span>
              Mật khẩu tạm cho {tempPass.name}
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <code className="flex-1 select-all font-mono text-xl font-black tracking-wider text-slate-900">{tempPass.password}</code>
              <button type="button"
                onClick={() => navigator.clipboard?.writeText(tempPass.password).then(() => toast.success("Đã chép mật khẩu tạm"), () => {})}
                className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">
                <span className="material-symbols-outlined text-[16px]">content_copy</span>Chép
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-500">
              Mật khẩu chỉ hiện một lần. Báo cho người dùng{tempPass.phone ? ` qua số ${tempPass.phone}` : ""}; họ đăng nhập
              rồi đổi mật khẩu mới trong Hồ sơ (họ cũng nhận được thông báo nhắc đổi).
            </p>
            <button type="button" onClick={() => setTempPass(null)}
              className="mt-5 w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:opacity-90">
              Đã báo cho người dùng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
