import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/site";

export const metadata: Metadata = { title: "Chính sách huỷ phòng — StayMaster" };

const RULES: { status: string; tone: string; self: string; how: string }[] = [
  {
    status: "Chờ thanh toán",
    tone: "bg-amber-100 text-amber-700",
    self: "Được",
    how: "Bấm huỷ trong “Đơn đặt phòng của tôi”. Bạn chưa trả tiền nên không mất gì. Nếu không làm gì, đơn tự huỷ sau 30 phút.",
  },
  {
    status: "Đã xác nhận",
    tone: "bg-blue-100 text-blue-700",
    self: "Không",
    how: "Nhắn chủ nhà hoặc liên hệ StayMaster. Việc hoàn tiền được xử lý thủ công theo thoả thuận.",
  },
  {
    status: "Đang lưu trú / Hoàn thành",
    tone: "bg-green-100 text-green-700",
    self: "Không",
    how: "Có vấn đề với kỳ nghỉ, bạn liên hệ chủ nhà hoặc StayMaster kèm mã đơn.",
  },
];

export default function CancellationPolicyPage() {
  return (
    <main className="bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <Breadcrumb current="Chính sách huỷ phòng" />
        <header className="mb-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-2xl">event_busy</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Chính sách huỷ phòng</h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-500">
            Cách huỷ đơn và hoàn tiền đang áp dụng trên StayMaster, tuỳ theo đơn của bạn đã thanh toán hay chưa.
          </p>
        </header>

        <div className="space-y-4">
          <section className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
            <h2 className="flex items-center gap-2 px-5 pt-5 text-lg font-black text-slate-900 sm:px-7 sm:pt-7">
              <span className="material-symbols-outlined text-primary">table_view</span>
              Tóm tắt
            </h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {RULES.map(rule => (
                <li key={rule.status} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:gap-4 sm:px-7">
                  <span className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-black sm:w-48 sm:text-center ${rule.tone}`}>{rule.status}</span>
                  <div className="text-sm leading-relaxed text-slate-600">
                    <p className="font-black text-slate-900">Tự huỷ trên trang: {rule.self}</p>
                    <p>{rule.how}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <Section icon="timer" title="Đơn chưa thanh toán được giữ phòng 30 phút">
            <p>
              Sau khi bạn đặt, phòng được giữ cho bạn trong 30 phút để chuyển khoản. Trong thời gian này, khách khác không đặt được phòng đó cho cùng ngày.
            </p>
            <p>
              Quá 30 phút mà StayMaster chưa nhận được tiền, đơn tự huỷ và phòng mở lại cho người khác. Bạn có thể đặt lại nếu phòng vẫn còn trống.
            </p>
            <p>
              Muốn huỷ sớm, bạn vào{" "}
              <Link href="/my-bookings" className="font-bold text-primary hover:underline">
                Đơn đặt phòng của tôi
              </Link>{" "}
              và bấm huỷ ở đơn đang “Chờ thanh toán”.
            </p>
          </Section>

          <Section icon="verified" title="Đơn đã thanh toán">
            <p>
              Khi StayMaster nhận đúng số tiền với nội dung “BK&lt;mã đơn&gt;”, đơn tự chuyển sang “Đã xác nhận” và bạn nhận thông báo trên StayMaster. Từ lúc này bạn không tự huỷ được trên trang nữa.
            </p>
            <p>Nếu muốn huỷ hoặc cần hoàn tiền:</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Nhắn chủ nhà qua khung chat hoặc hòm thư, nói rõ mã đơn và lý do.</li>
              <li>
                Hoặc liên hệ StayMaster qua{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-primary hover:underline">
                  {SUPPORT_EMAIL}
                </a>{" "}
                hay số{" "}
                <a href={SUPPORT_PHONE_HREF} className="font-bold text-primary hover:underline">
                  {SUPPORT_PHONE}
                </a>
                .
              </li>
            </ol>
            <p>
              Việc hoàn tiền được xử lý thủ công theo thoả thuận giữa bạn, chủ nhà và StayMaster. Số tiền được hoàn và thời gian nhận lại tiền tuỳ từng trường hợp, StayMaster không cam kết một thời hạn cố định.
            </p>
          </Section>

          <Section icon="report" title="Đã chuyển khoản nhưng đơn chưa xác nhận">
            <p>
              Đơn chỉ tự xác nhận khi số tiền và nội dung chuyển khoản khớp với đơn. Nếu bạn chuyển thiếu, ghi sai nội dung, hoặc chuyển sau khi đơn đã tự huỷ, hãy liên hệ StayMaster ngay, gửi kèm mã đơn và ảnh chụp giao dịch để được kiểm tra.
            </p>
          </Section>
        </div>

        <RelatedLinks
          links={[
            { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
            { href: "/dieu-khoan", label: "Điều khoản sử dụng" },
            { href: "/lien-he", label: "Liên hệ" },
          ]}
        />
      </div>
    </main>
  );
}

function Breadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="Đường dẫn" className="mb-6 flex items-center gap-1 text-xs font-bold text-slate-400">
      <Link href="/" className="hover:text-primary">
        Trang chủ
      </Link>
      <span className="material-symbols-outlined text-sm">chevron_right</span>
      <span className="text-slate-600">{current}</span>
    </nav>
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

function RelatedLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <div className="mt-10 flex flex-wrap gap-2">
      {links.map(link => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-primary hover:text-primary"
        >
          {link.label}
        </Link>
      ))}
    </div>
  );
}
