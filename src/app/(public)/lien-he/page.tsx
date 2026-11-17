import type { Metadata } from "next";
import Link from "next/link";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/site";

export const metadata: Metadata = { title: "Liên hệ — StayMaster" };

const WHO_TO_ASK: { icon: string; topic: string; answer: string }[] = [
  {
    icon: "bed",
    topic: "Hỏi về phòng: giờ nhận phòng, chỗ đỗ xe, đường đi, yêu cầu riêng",
    answer: "Nhắn chủ nhà bằng ô “Hỏi chủ nhà” trên trang phòng. Khi chủ nhà trả lời, bạn xem trong khung chat và nhận thông báo ở biểu tượng chuông.",
  },
  {
    icon: "smart_toy",
    topic: "Câu hỏi chung: cách đặt phòng, thanh toán, tìm phòng theo nhu cầu",
    answer: "Hỏi trợ lý AI ở góc màn hình. Câu nào trợ lý chưa chắc sẽ được chuyển cho chủ nhà hoặc StayMaster.",
  },
  {
    icon: "payments",
    topic: "Đã chuyển khoản mà đơn chưa xác nhận, muốn huỷ đơn đã thanh toán, hoàn tiền",
    answer: "Liên hệ StayMaster qua email hoặc điện thoại bên dưới.",
  },
  {
    icon: "storefront",
    topic: "Bạn là chủ nhà",
    answer: "Đăng nhập trang quản lý và mở mục Trợ giúp, hoặc liên hệ StayMaster qua email.",
  },
];

export default function ContactPage() {
  return (
    <main className="bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <nav aria-label="Đường dẫn" className="mb-6 flex items-center gap-1 text-xs font-bold text-slate-400">
          <Link href="/" className="hover:text-primary">
            Trang chủ
          </Link>
          <span className="material-symbols-outlined text-sm">chevron_right</span>
          <span className="text-slate-600">Liên hệ</span>
        </nav>

        <header className="mb-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-2xl">support_agent</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Liên hệ StayMaster</h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-500">
            Bạn cần giúp về đơn đặt phòng, thanh toán hay tài khoản? Gửi email hoặc gọi cho chúng tôi.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="group flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white">
              <span className="material-symbols-outlined">mail</span>
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-black uppercase tracking-wide text-slate-400">Email</span>
              <span className="block truncate font-black text-slate-900 group-hover:text-primary">{SUPPORT_EMAIL}</span>
            </span>
          </a>
          <a
            href={SUPPORT_PHONE_HREF}
            className="group flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white">
              <span className="material-symbols-outlined">call</span>
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-black uppercase tracking-wide text-slate-400">Điện thoại</span>
              <span className="block truncate font-black text-slate-900 group-hover:text-primary">{SUPPORT_PHONE}</span>
            </span>
          </a>
        </div>

        <section className="mt-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-black text-slate-900">
            <span className="material-symbols-outlined text-primary">fact_check</span>
            Khi liên hệ, bạn gửi kèm
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
            <li className="flex gap-2">
              <span className="material-symbols-outlined text-lg text-emerald-500">check</span>
              Mã đơn, xem trong “Đơn đặt phòng của tôi” (nội dung chuyển khoản chính là BK + mã đơn, ví dụ BK123).
            </li>
            <li className="flex gap-2">
              <span className="material-symbols-outlined text-lg text-emerald-500">check</span>
              Email bạn dùng để đăng ký tài khoản.
            </li>
            <li className="flex gap-2">
              <span className="material-symbols-outlined text-lg text-emerald-500">check</span>
              Ảnh chụp giao dịch chuyển khoản, nếu bạn hỏi về thanh toán.
            </li>
          </ul>
          <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm font-medium leading-relaxed text-amber-800">
            StayMaster không bao giờ hỏi mật khẩu của bạn. Đừng gửi mật khẩu qua email, điện thoại hay khung chat.
          </p>
        </section>

        <section className="mt-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-black text-slate-900">
            <span className="material-symbols-outlined text-primary">alt_route</span>
            Nên hỏi ai?
          </h2>
          <ul className="mt-4 space-y-4">
            {WHO_TO_ASK.map(item => (
              <li key={item.topic} className="flex gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-xl">{item.icon}</span>
                </span>
                <div className="text-sm leading-relaxed">
                  <p className="font-black text-slate-900">{item.topic}</p>
                  <p className="text-slate-600">{item.answer}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-10 flex flex-wrap gap-2">
          {[
            { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
            { href: "/chinh-sach-huy", label: "Chính sách huỷ phòng" },
            { href: "/my-bookings", label: "Đơn đặt phòng của tôi" },
          ].map(link => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-primary hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
