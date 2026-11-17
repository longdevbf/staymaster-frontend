import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Câu hỏi thường gặp — StayMaster" };

const linkClass = "font-bold text-primary hover:underline";

const FAQS: { q: string; a: ReactNode }[] = [
  {
    q: "Giá phòng gồm những gì?",
    a: (
      <p>
        Số tiền bạn trả gồm tiền phòng (giá mỗi đêm nhân số đêm), phí dịch vụ StayMaster 10% và thuế 5%. Cả ba khoản được hiện đủ trước khi bạn xác nhận đặt phòng.
      </p>
    ),
  },
  {
    q: "Tôi thanh toán bằng cách nào?",
    a: (
      <p>
        Bằng chuyển khoản VietQR. Sau khi đặt, bạn quét mã QR bằng ứng dụng ngân hàng: mã đã có sẵn số tiền và nội dung chuyển khoản “BK&lt;mã đơn&gt;”. Nếu chuyển tay, bạn nhớ ghi đúng nội dung này để hệ thống nhận ra đơn của bạn.
      </p>
    ),
  },
  {
    q: "Bao lâu thì đơn được xác nhận?",
    a: (
      <p>
        Khi StayMaster nhận đúng số tiền, đơn tự chuyển sang “Đã xác nhận” và bạn nhận thông báo trên StayMaster. Không cần chờ chủ nhà duyệt. Nếu đã chuyển khoản mà đơn vẫn chưa xác nhận, bạn{" "}
        <Link href="/lien-he" className={linkClass}>
          liên hệ StayMaster
        </Link>{" "}
        kèm ảnh chụp giao dịch.
      </p>
    ),
  },
  {
    q: "Tôi có bao lâu để chuyển khoản?",
    a: (
      <p>
        Đơn chưa thanh toán được giữ phòng 30 phút. Quá thời gian này mà chưa nhận được tiền, đơn tự huỷ và phòng mở lại cho khách khác. Bạn có thể đặt lại nếu phòng vẫn còn trống.
      </p>
    ),
  },
  {
    q: "Tôi muốn huỷ đơn thì làm sao?",
    a: (
      <>
        <p>
          Đơn đang “Chờ thanh toán”: bạn tự huỷ trong{" "}
          <Link href="/my-bookings" className={linkClass}>
            Đơn đặt phòng của tôi
          </Link>
          .
        </p>
        <p>
          Đơn đã thanh toán: bạn nhắn chủ nhà qua khung chat / hòm thư hoặc liên hệ StayMaster. Việc hoàn tiền được xử lý thủ công theo thoả thuận, không có thời hạn cố định. Xem thêm{" "}
          <Link href="/chinh-sach-huy" className={linkClass}>
            Chính sách huỷ phòng
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    q: "Làm sao hỏi chủ nhà trước khi đặt?",
    a: (
      <p>
        Trên trang phòng có ô “Hỏi chủ nhà”. Bạn cần đăng nhập để gửi. Khi chủ nhà trả lời, bạn xem câu trả lời trong khung chat ở góc màn hình và nhận thông báo ở biểu tượng chuông.
      </p>
    ),
  },
  {
    q: "Trợ lý AI trả lời được những gì?",
    a: (
      <p>
        Trợ lý trả lời các câu hỏi chung như tìm phòng theo nơi và mức giá, cách đặt phòng, cách thanh toán. Câu nào trợ lý không chắc sẽ được chuyển cho chủ nhà hoặc StayMaster trả lời. Trợ lý không tiết lộ thông tin cá nhân của bạn hay của khách khác. Giá và tình trạng phòng chính xác nhất là trên trang phòng và trang thanh toán.
      </p>
    ),
  },
  {
    q: "Tôi lấy hoá đơn ở đâu?",
    a: (
      <p>
        Sau khi trả phòng, bạn vào{" "}
        <Link href="/my-bookings" className={linkClass}>
          Đơn đặt phòng của tôi
        </Link>{" "}
        và tải hoá đơn PDF của đơn đó.
      </p>
    ),
  },
  {
    q: "Khi nào tôi viết được đánh giá?",
    a: (
      <p>
        Sau khi đơn hoàn thành (bạn đã trả phòng). Mỗi đơn đã hoàn thành được viết một đánh giá. Chủ nhà có thể trả lời đánh giá của bạn công khai.
      </p>
    ),
  },
  {
    q: "Nút “Gợi ý gần tôi” có lưu vị trí của tôi không?",
    a: (
      <p>
        Không. Trình duyệt chỉ hỏi vị trí khi bạn bấm nút này. Vị trí được dùng một lần để sắp xếp phòng gần bạn và không được lưu lại. Xem thêm{" "}
        <Link href="/quyen-rieng-tu" className={linkClass}>
          Quyền riêng tư
        </Link>
        .
      </p>
    ),
  },
];

export default function FaqPage() {
  return (
    <main className="bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <nav aria-label="Đường dẫn" className="mb-6 flex items-center gap-1 text-xs font-bold text-slate-400">
          <Link href="/" className="hover:text-primary">
            Trang chủ
          </Link>
          <span className="material-symbols-outlined text-sm">chevron_right</span>
          <span className="text-slate-600">Câu hỏi thường gặp</span>
        </nav>

        <header className="mb-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-2xl">quiz</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Câu hỏi thường gặp</h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-500">
            Những điều khách hay hỏi khi đặt phòng trên StayMaster. Bấm vào câu hỏi để xem trả lời.
          </p>
        </header>

        <div className="space-y-3">
          {FAQS.map(item => (
            <details
              key={item.q}
              className="group rounded-2xl border border-slate-100 bg-white shadow-sm open:border-primary/30 open:shadow-md"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-black text-slate-900 [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="material-symbols-outlined shrink-0 text-slate-400 transition-transform group-open:rotate-180">expand_more</span>
              </summary>
              <div className="space-y-2 px-5 pb-5 text-sm leading-relaxed text-slate-600">{item.a}</div>
            </details>
          ))}
        </div>

        <section className="mt-8 flex flex-col gap-4 rounded-3xl bg-primary/5 p-6 ring-1 ring-primary/10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-black text-slate-900">Chưa thấy câu trả lời?</h2>
            <p className="mt-1 text-sm font-medium text-slate-600">
              Hỏi trợ lý AI ở góc màn hình, hoặc gửi email tới {SUPPORT_EMAIL}.
            </p>
          </div>
          <Link
            href="/lien-he"
            className="flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-black text-white transition hover:bg-primary/90"
          >
            <span className="material-symbols-outlined text-lg">support_agent</span>
            Liên hệ hỗ trợ
          </Link>
        </section>
      </div>
    </main>
  );
}
