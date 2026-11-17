import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Quyền riêng tư — StayMaster" };

const linkClass = "font-bold text-primary hover:underline";

const COLLECTED: { icon: string; what: string; why: string }[] = [
  { icon: "badge", what: "Họ tên, email, số điện thoại", why: "Khi bạn đăng ký. Dùng để đăng nhập, gửi email xác nhận đơn và để chủ nhà liên lạc khi bạn đặt phòng." },
  { icon: "receipt_long", what: "Lịch sử đặt phòng", why: "Phòng, ngày ở, số tiền, trạng thái thanh toán. Dùng để quản lý đơn, xuất hoá đơn và gợi ý phòng phù hợp với bạn." },
  { icon: "chat", what: "Nội dung chat", why: "Tin nhắn với trợ lý AI, với chủ nhà và với StayMaster, để trả lời bạn và giữ lại lịch sử trao đổi." },
  { icon: "reviews", what: "Đánh giá bạn viết", why: "Hiện công khai trên trang phòng kèm tên và ảnh đại diện của bạn." },
  {
    icon: "my_location",
    what: "Vị trí",
    why: "Chỉ khi bạn bấm “Gợi ý gần tôi”. Vị trí được dùng một lần để sắp xếp phòng gần bạn và không được lưu lại.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <nav aria-label="Đường dẫn" className="mb-6 flex items-center gap-1 text-xs font-bold text-slate-400">
          <Link href="/" className="hover:text-primary">
            Trang chủ
          </Link>
          <span className="material-symbols-outlined text-sm">chevron_right</span>
          <span className="text-slate-600">Quyền riêng tư</span>
        </nav>

        <header className="mb-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-2xl">shield_person</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Quyền riêng tư</h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-500">
            StayMaster thu thập những thông tin nào, dùng vào việc gì, và ai được xem.
          </p>
          <p className="mt-2 text-xs font-bold text-slate-400">Cập nhật: tháng 11/2026</p>
        </header>

        <div className="space-y-4">
          <Section icon="inventory_2" title="Thông tin chúng tôi thu thập">
            <ul className="space-y-4">
              {COLLECTED.map(item => (
                <li key={item.what} className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <span className="material-symbols-outlined text-xl">{item.icon}</span>
                  </span>
                  <div>
                    <p className="font-black text-slate-900">{item.what}</p>
                    <p>{item.why}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="rounded-2xl bg-slate-50 p-4">
              Nếu bạn là chủ nhà, StayMaster lưu thêm thông tin kinh doanh, địa chỉ cơ sở và tài khoản ngân hàng nhận tiền mà bạn nhập trong phần Cài đặt.
            </p>
          </Section>

          <Section icon="visibility" title="Ai được xem thông tin của bạn">
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <span className="font-bold text-slate-900">Chủ nhà</span> chỉ thấy thông tin khách của những đơn đặt tại cơ sở của mình, để chuẩn bị phòng và liên lạc với bạn.
              </li>
              <li>
                <span className="font-bold text-slate-900">Quản trị viên StayMaster</span> xem được để hỗ trợ, kiểm tra thanh toán và duyệt phòng. Các thao tác quan trọng như duyệt phòng, khoá tài khoản, xử lý rút tiền được ghi vào nhật ký thao tác để kiểm tra lại khi cần.
              </li>
              <li>
                <span className="font-bold text-slate-900">Trợ lý AI</span> không tiết lộ thông tin cá nhân của bạn hay của khách khác.
              </li>
              <li>
                <span className="font-bold text-slate-900">Khách khác</span> chỉ thấy đánh giá bạn viết công khai.
              </li>
            </ul>
          </Section>

          <Section icon="smart_toy" title="Khi bạn chat với trợ lý AI">
            <p>
              Để tạo câu trả lời, nội dung bạn gửi cho trợ lý có thể được chuyển tới nhà cung cấp dịch vụ AI mà StayMaster sử dụng. Bạn đừng gửi mật khẩu, số thẻ hay giấy tờ tuỳ thân trong khung chat.
            </p>
          </Section>

          <Section icon="lock" title="Bảo vệ tài khoản">
            <ul className="list-disc space-y-1 pl-5">
              <li>Mật khẩu được mã hoá bằng Bcrypt trước khi lưu. Không ai, kể cả StayMaster, đọc được mật khẩu gốc của bạn.</li>
              <li>Quên mật khẩu: bạn nhận đường link đặt lại qua email, link chỉ dùng được một lần và hết hạn sau 30 phút.</li>
              <li>Trình duyệt lưu mã đăng nhập để bạn không phải đăng nhập lại mỗi lần. Bấm đăng xuất sẽ xoá mã này khỏi trình duyệt.</li>
            </ul>
          </Section>

          <Section icon="manage_accounts" title="Quyền của bạn">
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Xem và sửa thông tin cá nhân trong trang{" "}
                <Link href="/profile" className={linkClass}>
                  Hồ sơ
                </Link>
                .
              </li>
              <li>
                Muốn hỏi về dữ liệu của mình hoặc yêu cầu xoá tài khoản, bạn gửi email tới{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
                  {SUPPORT_EMAIL}
                </a>{" "}
                từ email đã đăng ký.
              </li>
            </ul>
          </Section>
        </div>

        <div className="mt-10 flex flex-wrap gap-2">
          {[
            { href: "/dieu-khoan", label: "Điều khoản sử dụng" },
            { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
            { href: "/lien-he", label: "Liên hệ" },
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

function Section({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="flex items-start gap-2 text-lg font-black text-slate-900">
        <span className="material-symbols-outlined mt-0.5 text-primary">{icon}</span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}
