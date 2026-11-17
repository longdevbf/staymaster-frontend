import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/site";

export const metadata: Metadata = { title: "Điều khoản sử dụng — StayMaster" };

const linkClass = "font-bold text-primary hover:underline";

export default function TermsPage() {
  return (
    <main className="bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <nav aria-label="Đường dẫn" className="mb-6 flex items-center gap-1 text-xs font-bold text-slate-400">
          <Link href="/" className="hover:text-primary">
            Trang chủ
          </Link>
          <span className="material-symbols-outlined text-sm">chevron_right</span>
          <span className="text-slate-600">Điều khoản sử dụng</span>
        </nav>

        <header className="mb-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-2xl">gavel</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Điều khoản sử dụng</h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-500">
            Những điều bạn đồng ý khi dùng StayMaster để đặt phòng hoặc đăng phòng. Chúng tôi viết ngắn gọn, đúng với cách hệ thống đang hoạt động.
          </p>
          <p className="mt-2 text-xs font-bold text-slate-400">Cập nhật: tháng 11/2026</p>
        </header>

        <div className="space-y-4">
          <Section n={1} title="StayMaster là gì">
            <p>
              StayMaster là trang đặt phòng nhà nghỉ, khách sạn, homestay. Chủ nhà đăng phòng, khách tìm và đặt phòng, StayMaster nhận tiền thanh toán, chuyển phần của chủ nhà và hỗ trợ hai bên khi cần.
            </p>
            <p>
              Chủ nhà chịu trách nhiệm về phòng của mình: thông tin, hình ảnh, giá đăng trên trang và việc đón khách đúng như đã đăng.
            </p>
          </Section>

          <Section n={2} title="Tài khoản">
            <ul className="list-disc space-y-1 pl-5">
              <li>Bạn cần tài khoản để đặt phòng, nhắn tin cho chủ nhà và viết đánh giá.</li>
              <li>Thông tin đăng ký (họ tên, email, số điện thoại) cần đúng, để chủ nhà và StayMaster liên lạc được khi cần.</li>
              <li>Bạn tự giữ mật khẩu. StayMaster không bao giờ hỏi mật khẩu của bạn.</li>
            </ul>
          </Section>

          <Section n={3} title="Giá và thanh toán">
            <ul className="list-disc space-y-1 pl-5">
              <li>Số tiền phải trả gồm tiền phòng, phí dịch vụ StayMaster 10% và thuế 5%, được hiện đủ trước khi bạn đặt.</li>
              <li>Thanh toán bằng chuyển khoản VietQR với nội dung “BK&lt;mã đơn&gt;”.</li>
              <li>Khi nhận đúng số tiền, đơn tự chuyển sang “Đã xác nhận” và bạn nhận thông báo trên StayMaster.</li>
            </ul>
          </Section>

          <Section n={4} title="Giữ phòng và huỷ đơn">
            <ul className="list-disc space-y-1 pl-5">
              <li>Đơn chưa thanh toán được giữ phòng 30 phút, quá hạn thì tự huỷ.</li>
              <li>Bạn tự huỷ được đơn đang “Chờ thanh toán” trong “Đơn đặt phòng của tôi”.</li>
              <li>
                Đơn đã thanh toán muốn huỷ hoặc hoàn tiền: bạn liên hệ chủ nhà hoặc StayMaster. Việc hoàn tiền được xử lý thủ công theo thoả thuận, không có thời hạn cố định. Chi tiết ở{" "}
                <Link href="/chinh-sach-huy" className={linkClass}>
                  Chính sách huỷ phòng
                </Link>
                .
              </li>
            </ul>
          </Section>

          <Section n={5} title="Nhận phòng, trả phòng và hoá đơn">
            <ul className="list-disc space-y-1 pl-5">
              <li>Bạn nhận và trả phòng theo ngày trong đơn, theo giờ và nội quy của chỗ ở.</li>
              <li>Có thắc mắc về giờ giấc hay nội quy, bạn hỏi chủ nhà trước qua ô “Hỏi chủ nhà” trên trang phòng.</li>
              <li>Sau khi trả phòng, bạn tải được hoá đơn PDF trong “Đơn đặt phòng của tôi”.</li>
            </ul>
          </Section>

          <Section n={6} title="Đánh giá">
            <ul className="list-disc space-y-1 pl-5">
              <li>Mỗi đơn đã hoàn thành được viết một đánh giá cho chỗ ở.</li>
              <li>Hãy viết đúng trải nghiệm của bạn. Không đăng lời lẽ xúc phạm, quảng cáo hay thông tin cá nhân của người khác.</li>
              <li>Chủ nhà có thể trả lời đánh giá công khai.</li>
            </ul>
          </Section>

          <Section n={7} title="Trợ lý AI">
            <p>
              Trợ lý AI trả lời các câu hỏi chung và không tiết lộ thông tin cá nhân. Câu trả lời của trợ lý chỉ để tham khảo; câu nào không chắc sẽ được chuyển cho chủ nhà hoặc StayMaster. Giá và tình trạng phòng chính xác là trên trang phòng và trang thanh toán.
            </p>
          </Section>

          <Section n={8} title="Dành cho chủ nhà">
            <ul className="list-disc space-y-1 pl-5">
              <li>Đăng phòng miễn phí. Phòng mới chờ quản trị viên StayMaster duyệt rồi mới hiện cho khách.</li>
              <li>StayMaster thu phí dịch vụ 10% từ khách. Chủ nhà nhận số tiền khách trả, trừ phí dịch vụ này.</li>
              <li>Tiền của mỗi đơn được cộng vào số dư khi khách trả phòng.</li>
              <li>Chủ nhà gửi yêu cầu rút tiền về tài khoản ngân hàng; quản trị viên duyệt và đính kèm ảnh chứng từ chuyển khoản.</li>
              <li>Chủ nhà chỉ dùng thông tin khách để phục vụ đơn đặt phòng tại cơ sở của mình.</li>
            </ul>
          </Section>

          <Section n={9} title="Thay đổi điều khoản">
            <p>Khi điều khoản thay đổi, nội dung mới được cập nhật trên trang này cùng ngày cập nhật.</p>
          </Section>

          <Section n={10} title="Liên hệ">
            <p>
              Có câu hỏi về điều khoản, bạn gửi email tới{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
                {SUPPORT_EMAIL}
              </a>{" "}
              hoặc gọi{" "}
              <a href={SUPPORT_PHONE_HREF} className={linkClass}>
                {SUPPORT_PHONE}
              </a>
              . Xem thêm{" "}
              <Link href="/quyen-rieng-tu" className={linkClass}>
                Quyền riêng tư
              </Link>
              .
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="flex items-center gap-3 text-lg font-black text-slate-900">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-black text-primary">{n}</span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}
