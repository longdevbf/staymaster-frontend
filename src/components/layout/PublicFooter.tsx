import Link from "next/link";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/site";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Khám phá",
    links: [
      { label: "Tìm phòng", href: "/discovery" },
      { label: "Đơn đặt phòng của tôi", href: "/my-bookings" },
      { label: "Trở thành chủ nhà", href: "/login?mode=register-partner" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "Liên hệ", href: "/lien-he" },
      { label: "Chính sách huỷ phòng", href: "/chinh-sach-huy" },
      { label: "Câu hỏi thường gặp", href: "/cau-hoi-thuong-gap" },
    ],
  },
  {
    title: "Pháp lý",
    links: [
      { label: "Điều khoản sử dụng", href: "/dieu-khoan" },
      { label: "Quyền riêng tư", href: "/quyen-rieng-tu" },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white px-4 py-12 sm:px-6 md:px-12">
      <div className="container mx-auto">
        <div className="mb-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 md:gap-12">
          <div className="col-span-2 flex max-w-xs flex-col gap-5 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 text-primary transition-opacity hover:opacity-80">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                <span className="material-symbols-outlined text-xl">night_shelter</span>
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900">StayMaster</span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-500">
              Đặt phòng nhà nghỉ, khách sạn, homestay trên khắp Việt Nam. Thanh toán bằng VietQR, đơn tự xác nhận khi nhận đủ tiền.
            </p>
            <div className="flex flex-col gap-2 text-sm">
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2 text-slate-600 transition-colors hover:text-primary">
                <span className="material-symbols-outlined text-lg text-slate-400">mail</span>
                {SUPPORT_EMAIL}
              </a>
              <a href={SUPPORT_PHONE_HREF} className="flex items-center gap-2 text-slate-600 transition-colors hover:text-primary">
                <span className="material-symbols-outlined text-lg text-slate-400">call</span>
                {SUPPORT_PHONE}
              </a>
            </div>
          </div>

          {COLUMNS.map(column => (
            <div key={column.title}>
              <h4 className="mb-5 text-sm font-bold uppercase tracking-wider text-slate-900">{column.title}</h4>
              <ul className="flex flex-col gap-3 text-sm">
                {column.links.map(link => (
                  <li key={link.href}>
                    <Link className="text-slate-500 transition-colors hover:text-primary" href={link.href}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-6 text-xs text-slate-400">
          <p>© 2026 StayMaster</p>
        </div>
      </div>
    </footer>
  );
}
