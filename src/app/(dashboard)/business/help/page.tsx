"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { normalizeText } from "@/lib/text";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/site";
import { PhotoBackdrop } from "@/components/ui/PhotoBackdrop";

type Block =
  | { kind: "p"; text: string }
  | { kind: "steps"; items: string[] }
  | { kind: "list"; items: string[] }
  | { kind: "formula"; text: string }
  | { kind: "tip"; text: string }
  | { kind: "contact" };

interface Article {
  id: string;
  icon: string;
  title: string;
  summary: string;
  blocks: Block[];
  link?: { href: string; label: string };
}

const ARTICLES: Article[] = [
  {
    id: "dang-phong",
    icon: "add_home",
    title: "Đăng phòng mới",
    summary: "Tạo bài đăng, thêm ảnh và tiện nghi. Phòng mới chờ quản trị viên duyệt rồi mới hiện cho khách.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Vào mục “Cơ sở & phòng” ở thanh bên trái, bấm “Tạo bài đăng mới”.",
          "Điền tên phòng, mã số phòng, loại phòng, số giường, diện tích, giá gốc mỗi đêm và số người tối đa.",
          "Viết mô tả chi tiết, tải ảnh phòng lên và chọn các tiện nghi có trong phòng.",
          "Lưu bài đăng. Phòng mới ở trạng thái chờ duyệt.",
        ],
      },
      {
        kind: "p",
        text: "Quản trị viên StayMaster xem và duyệt phòng. Sau khi được duyệt, phòng mới hiện trên trang tìm kiếm và khách mới đặt được.",
      },
      {
        kind: "tip",
        text: "Ảnh sáng, rõ, chụp đủ giường, phòng tắm và cửa sổ giúp khách dễ chọn hơn. Giá bạn nhập là tiền phòng mỗi đêm; phí dịch vụ 10% và thuế 5% được cộng thêm cho khách khi đặt.",
      },
    ],
    link: { href: "/business/listings", label: "Mở Cơ sở & phòng" },
  },
  {
    id: "ho-so-co-so",
    icon: "storefront",
    title: "Hoàn thiện hồ sơ cơ sở",
    summary: "Địa chỉ, vị trí trên bản đồ, giờ nhận và trả phòng giúp khách tìm thấy và đến đúng chỗ.",
    blocks: [
      {
        kind: "p",
        text: "Cơ sở có địa chỉ đầy đủ và vị trí đúng trên bản đồ sẽ hiện đúng khi khách tìm theo thành phố và khi khách bấm “Gợi ý gần tôi”.",
      },
      {
        kind: "steps",
        items: [
          "Vào “Cơ sở & phòng”, bấm “Sửa thông tin cơ sở” để cập nhật địa chỉ, vị trí trên bản đồ, ảnh và giờ nhận/trả phòng.",
          "Điền Thành phố / Tỉnh, Quận / Huyện, Phường / Xã và địa chỉ chi tiết (số nhà, tên đường).",
          "Chọn đúng vị trí cơ sở trên bản đồ để khách xem được đường đi.",
          "Ghi giờ nhận phòng và giờ trả phòng, thêm mô tả giới thiệu và ảnh đại diện cơ sở, rồi lưu thông tin.",
        ],
      },
      {
        kind: "tip",
        text: "Giờ nhận và trả phòng nên ghi rõ, ví dụ “Nhận phòng từ 14:00, trả phòng trước 12:00”, để khách sắp xếp chuyến đi.",
      },
    ],
    link: { href: "/business/listings", label: "Mở Cơ sở & phòng" },
  },
  {
    id: "don-moi",
    icon: "receipt_long",
    title: "Đơn mới và xác nhận đơn",
    summary: "Đơn tự xác nhận khi khách chuyển khoản. Đơn chưa thanh toán tự huỷ sau 30 phút.",
    blocks: [
      { kind: "p", text: "Khi khách đặt phòng, đơn ở trạng thái chờ thanh toán và phòng được giữ cho khách trong 30 phút." },
      {
        kind: "list",
        items: [
          "Khách chuyển khoản VietQR đúng số tiền với nội dung “BK<mã đơn>”: đơn tự chuyển sang “Đã xác nhận”. Bạn không cần bấm duyệt.",
          "Khách báo đã chuyển mà đơn vẫn chờ: bấm “Kiểm tra tiền” ở trang Tổng quan để hỏi lại SePay. Đơn chưa nhận đủ tiền thì không xác nhận được.",
          "Quá 30 phút mà chưa nhận được tiền: đơn tự huỷ và phòng mở lại cho khách khác.",
          "Khi chưa thanh toán, khách tự huỷ được đơn của mình.",
        ],
      },
      { kind: "p", text: "Bạn theo dõi đơn mới và đơn sắp đến ở trang Tổng quan và trang Check-in/Check-out." },
      {
        kind: "tip",
        text: "Khách đã thanh toán muốn huỷ hoặc xin hoàn tiền: bạn trao đổi với khách trong Hòm thư và báo cho StayMaster. Việc hoàn tiền được xử lý thủ công theo thoả thuận giữa khách, bạn và StayMaster.",
      },
    ],
    link: { href: "/business/dashboard", label: "Mở Tổng quan" },
  },
  {
    id: "checkin-checkout",
    icon: "person_check",
    title: "Check-in và check-out",
    summary: "Check-in từ ngày nhận phòng. Check-out xong, tiền của đơn được cộng vào số dư.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Vào mục “Check-in/Check-out” ở thanh bên trái.",
          "Khi khách đến, tìm đơn của khách và bấm “Xác nhận check-in”. Bạn check-in được từ ngày nhận phòng ghi trong đơn, với đơn đã xác nhận.",
          "Khi khách trả phòng, bấm “Hoàn tất & check-out”.",
        ],
      },
      {
        kind: "p",
        text: "Sau khi check-out, đơn chuyển sang “Hoàn thành”: tiền của đơn được cộng vào số dư của bạn, khách tải được hoá đơn PDF và viết được đánh giá.",
      },
    ],
    link: { href: "/business/checkin-out", label: "Mở Check-in/Check-out" },
  },
  {
    id: "tien-ve-tai-khoan",
    icon: "account_balance_wallet",
    title: "Tiền về tài khoản của bạn",
    summary: "Bạn nhận số tiền khách trả trừ phí dịch vụ 10%. Rút về ngân hàng bằng yêu cầu rút tiền.",
    blocks: [
      {
        kind: "p",
        text: "Với mỗi đơn, bạn nhận tổng số tiền khách trả trừ phí dịch vụ 10% của StayMaster. Tiền được cộng vào số dư khi khách check-out (đơn hoàn thành).",
      },
      { kind: "formula", text: "Số dư khả dụng = Đã cộng từ đơn hoàn thành − Đã rút − Đang chờ rút" },
      {
        kind: "steps",
        items: [
          "Vào “Cài đặt”, thêm tài khoản ngân hàng nhận tiền (tên chủ tài khoản viết không dấu). Bạn có thể đặt một tài khoản làm mặc định.",
          "Vào “Số dư & rút tiền”, bấm “Yêu cầu rút tiền”, nhập số tiền (tối đa bằng số dư khả dụng) và chọn tài khoản nhận.",
          "Quản trị viên StayMaster duyệt yêu cầu, chuyển khoản cho bạn và đính kèm ảnh chứng từ chuyển khoản. Bạn xem chứng từ trong “Lịch sử rút tiền”.",
        ],
      },
      { kind: "tip", text: "Trong lúc chờ duyệt, số tiền đó nằm ở mục “Đang chờ rút” và không được tính vào số dư khả dụng." },
    ],
    link: { href: "/business/payments", label: "Mở Số dư & rút tiền" },
  },
  {
    id: "hom-thu",
    icon: "inbox",
    title: "Trả lời khách trong Hòm thư",
    summary: "Câu hỏi của khách về phòng nằm trong Hòm thư. Khách nhận thông báo khi bạn trả lời.",
    blocks: [
      {
        kind: "p",
        text: "Khách hỏi bạn bằng ô “Hỏi chủ nhà” trên trang phòng. Câu nào trợ lý AI chưa chắc cũng được chuyển sang cho bạn. Tất cả nằm trong mục Hòm thư.",
      },
      {
        kind: "steps",
        items: [
          "Mở “Hòm thư” ở thanh bên trái và chọn cuộc trò chuyện.",
          "Viết câu trả lời và gửi.",
          "Khách thấy câu trả lời trong khung chat trên trang và nhận thông báo có trả lời mới.",
        ],
      },
      { kind: "tip", text: "Trả lời sớm và rõ (giờ nhận phòng, chỗ đỗ xe, đường đi) giúp khách yên tâm đặt phòng." },
    ],
    link: { href: "/business/inbox", label: "Mở Hòm thư" },
  },
  {
    id: "danh-gia",
    icon: "reviews",
    title: "Đánh giá của khách",
    summary: "Khách đánh giá sau khi trả phòng. Bạn trả lời công khai được.",
    blocks: [
      {
        kind: "p",
        text: "Sau khi đơn hoàn thành, khách được viết một đánh giá (số sao và nhận xét) cho mỗi đơn. Đánh giá hiện công khai trên trang phòng.",
      },
      { kind: "p", text: "Bạn có thể trả lời công khai từng đánh giá. Câu trả lời hiện ngay dưới đánh giá, mọi khách xem phòng đều đọc được." },
      { kind: "tip", text: "Cảm ơn khách, trả lời lịch sự cả với đánh giá chưa tốt và nói rõ bạn đã cải thiện điều gì." },
    ],
  },
  {
    id: "lien-he-ho-tro",
    icon: "support_agent",
    title: "Liên hệ hỗ trợ",
    summary: "Gặp vấn đề với đơn, thanh toán, rút tiền hay tài khoản? Liên hệ StayMaster.",
    blocks: [
      { kind: "p", text: "Bạn gửi email hoặc gọi cho StayMaster:" },
      { kind: "contact" },
      { kind: "p", text: "Khi liên hệ, ghi kèm tên cơ sở và mã đơn hoặc ngày gửi yêu cầu rút tiền liên quan, để được kiểm tra nhanh hơn." },
    ],
  },
];

function searchText(article: Article): string {
  const parts = [article.title, article.summary];
  for (const block of article.blocks) {
    if (block.kind === "steps" || block.kind === "list") parts.push(...block.items);
    else if (block.kind === "contact") parts.push(SUPPORT_EMAIL, SUPPORT_PHONE, "email", "điện thoại");
    else parts.push(block.text);
  }
  return normalizeText(parts.join(" "));
}

const INDEX = ARTICLES.map(article => ({ article, text: searchText(article) }));

/** Lọc bài theo từ khoá, không phân biệt dấu; mọi từ đều phải có trong bài */
function filterArticles(query: string): Article[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return ARTICLES;
  return INDEX.filter(({ text }) => words.every(w => text.includes(w))).map(({ article }) => article);
}

export default function BusinessHelpCenter() {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const results = useMemo(() => filterArticles(query), [query]);

  const changeQuery = (value: string) => {
    setQuery(value);
    // Chỉ còn một bài khớp thì mở luôn bài đó
    const matches = filterArticles(value);
    if (value.trim() && matches.length === 1) setOpenId(matches[0].id);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 sm:p-10">
        <PhotoBackdrop variant="band" offset={2} />
        <div className="relative">
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">Trợ giúp cho chủ nhà</h1>
          <p className="mt-2 max-w-xl text-sm font-medium text-white/85 sm:text-base">
            Hướng dẫn ngắn về đăng phòng, đơn đặt phòng, nhận tiền và trả lời khách trên StayMaster.
          </p>
          <label className="mt-6 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xl shadow-indigo-900/20">
            <span className="material-symbols-outlined text-slate-400">search</span>
            <input
              type="search"
              value={query}
              onChange={e => changeQuery(e.target.value)}
              placeholder="Tìm hướng dẫn, ví dụ: rút tiền, check-in, duyệt phòng"
              aria-label="Tìm hướng dẫn"
              className="w-full min-w-0 border-0 bg-transparent p-0 text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:ring-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => changeQuery("")}
                aria-label="Xoá từ khoá"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            )}
          </label>
        </div>
      </header>

      <section>
        <p className="mb-3 px-1 text-xs font-black uppercase tracking-wider text-slate-400">
          {query.trim() ? `${results.length} bài phù hợp` : `${ARTICLES.length} bài hướng dẫn`}
        </p>

        {results.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-slate-200 bg-white px-6 py-12 text-center">
            <span className="material-symbols-outlined text-4xl text-slate-300">search_off</span>
            <p className="font-black text-slate-900">Không tìm thấy bài nào cho “{query.trim()}”</p>
            <p className="text-sm font-medium text-slate-500">Thử từ khoá ngắn hơn, hoặc liên hệ StayMaster ở cuối trang.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {results.map(article => {
              const open = openId === article.id;
              return (
                <li
                  key={article.id}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${open ? "border-primary/30 shadow-md" : "border-slate-100"}`}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`help-${article.id}`}
                    onClick={() => setOpenId(open ? null : article.id)}
                    className="flex w-full items-start gap-4 p-4 text-left sm:p-5"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${open ? "bg-primary text-white" : "bg-primary/10 text-primary"}`}
                    >
                      <span className="material-symbols-outlined">{article.icon}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-black text-slate-900">{article.title}</span>
                      <span className="mt-0.5 block text-sm font-medium text-slate-500">{article.summary}</span>
                    </span>
                    <span className={`material-symbols-outlined mt-2 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}>
                      expand_more
                    </span>
                  </button>
                  {open && (
                    <div id={`help-${article.id}`} className="space-y-4 border-t border-slate-100 px-4 pb-5 pt-4 text-sm leading-relaxed text-slate-600 sm:px-5 sm:pl-20">
                      {article.blocks.map((block, i) => (
                        <ArticleBlock key={i} block={block} />
                      ))}
                      {article.link && (
                        <Link
                          href={article.link.href}
                          className="inline-flex items-center gap-1 rounded-xl bg-primary/10 px-4 py-2 text-sm font-black text-primary transition hover:bg-primary/15"
                        >
                          {article.link.label}
                          <span className="material-symbols-outlined text-lg">arrow_forward</span>
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border-2 border-dashed border-primary/30 bg-primary/5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-slate-900">Vẫn cần hỗ trợ?</h2>
          <p className="mt-1 text-sm font-medium text-slate-600">Gửi email hoặc gọi cho StayMaster, ghi kèm tên cơ sở và mã đơn liên quan.</p>
        </div>
        <ContactLinks />
      </section>
    </div>
  );
}

function ArticleBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case "p":
      return <p>{block.text}</p>;
    case "steps":
      return (
        <ol className="space-y-2">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-black text-white">{i + 1}</span>
              <span className="pt-0.5">{item}</span>
            </li>
          ))}
        </ol>
      );
    case "list":
      return (
        <ul className="space-y-2">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className="material-symbols-outlined text-lg text-emerald-500">check_circle</span>
              <span className="pt-0.5">{item}</span>
            </li>
          ))}
        </ul>
      );
    case "formula":
      return <p className="rounded-xl bg-slate-900 px-4 py-3 font-mono text-[13px] font-bold text-white">{block.text}</p>;
    case "tip":
      return (
        <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-800">
          <span className="material-symbols-outlined text-lg text-amber-500">lightbulb</span>
          <span>{block.text}</span>
        </p>
      );
    case "contact":
      return <ContactLinks />;
  }
}

function ContactLinks() {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <a
        href={`mailto:${SUPPORT_EMAIL}`}
        className="flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-black text-white shadow-lg shadow-primary/20 transition hover:bg-primary/90"
      >
        <span className="material-symbols-outlined text-lg">mail</span>
        {SUPPORT_EMAIL}
      </a>
      <a
        href={SUPPORT_PHONE_HREF}
        className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:border-primary hover:text-primary"
      >
        <span className="material-symbols-outlined text-lg">call</span>
        {SUPPORT_PHONE}
      </a>
    </div>
  );
}
