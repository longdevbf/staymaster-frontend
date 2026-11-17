# Kế hoạch hoàn thiện StayMaster theo SRS

Mục tiêu: đưa frontend (`Hotel-Manager`) và backend (`hotel-manager-service`) đáp ứng `SRS_document.docx` trong **3 ngày**.
Claude viết code, nhóm duyệt từng phần trước khi gộp.

Mã mục SRS dùng trong file này theo thứ tự trong tài liệu: **2a** Xác thực, **2b** Khám phá & tìm kiếm, **2c** Đặt phòng,
**2d** Thanh toán, **2e** AI Service, **2f** Quản lý Đối tác, **2g** Quản trị viên; **3a** Hiệu năng, **3b** Khả năng sử dụng,
**3c** Bảo mật, **3d** Độ tin cậy, **3e** Mở rộng, **3f** Bảo trì.

## Trạng thái — 16/11/2026

**Đã làm xong toàn bộ việc trong kế hoạch**, ở nhánh local `feat/srs-day1` → `feat/srs-day2` → `feat/srs-day3`
của cả hai repo (chưa push). Mỗi ngày nối tiếp ngày trước, nên chỉ cần duyệt và gộp `feat/srs-day3`.

Đã kiểm tra:
- `backend/scripts/smoke_test.py`: 97 bước gọi API thật trên DB local (SQL Server trong Docker, nạp từ `database/QL_NhaNghi.sql`),
  gồm phân quyền, đặt/huỷ đơn, webhook SePay, số dư, hoá đơn, đăng nhập bằng SĐT, đặt lại mật khẩu, tiện nghi, đề xuất,
  chatbot, hòm thư, giới hạn request và câu trả lời thay thế khi AI tắt.
- Mở Chrome chạy qua 13 trang chính với 3 vai trò: không có lỗi console.
- Frontend: `tsc` và `next build` sạch; ESLint 0 lỗi (ban đầu 73 lỗi, 62 cảnh báo).

Cập nhật 17/11/2026: đã đối chiếu lại từng mục SRS (2a–2g, 3a–3f), tất cả đã có trong code và đã chạy thử.
Chatbot đã chạy với AI thật (DeepSeek, trả lời trong khoảng 2 giây, dưới mức 5 giây của SRS 3a).

Quyết định của chủ dự án (17/11/2026):
- **Thông báo dùng tin nhắn hệ thống, không bắt buộc email.** Các chỗ SRS ghi "gửi email" (đơn mới / duyệt / huỷ, thanh toán,
  chủ nhà trả lời) đều có thông báo trong chuông. Quên mật khẩu: người dùng liên hệ hỗ trợ, admin cấp mật khẩu tạm ở trang
  Người dùng. Code gửi email vẫn giữ: điền `Email:Smtp*` trên server là email chạy thêm, trang Quên mật khẩu tự gửi link.
- **AI dùng DeepSeek bằng key của chủ dự án**, đặt trên server qua `Ai__ApiKey` (không commit).

Còn lại: deploy (Vercel cho frontend, máy chủ .NET cho backend) và migration trên DB thật — xem `backend/DEPLOY.md`.

Khác với kế hoạch:
- Mô hình AI mặc định là `claude-opus-5-5` (đổi được qua `Ai:Model`); thêm chế độ `offline` để chạy không cần key.
- Tổng tiền đơn giờ gồm 10% phí dịch vụ và 5% thuế như trang thanh toán vẫn hiển thị (trước đây backend chỉ lưu tiền phòng).
- Bỏ trang mẫu `business/guesthouse/[id]`; thông tin cơ sở sửa ở trang Listings.
- Bảng tiện nghi đã có sẵn trong DB (`tien_ich`, `phong_tien_ich`) nên không cần tạo cột mới.

## Cấu trúc thư mục

```
Project1/
├── frontend/   # github.com/mnhquan/Hotel-Manager        Next.js 16, React 19, Tailwind 4
└── backend/    # github.com/mnhquan/hotel-manager-service ASP.NET Core 9, EF Core, SQL Server
```

Mỗi thư mục giữ git riêng để đẩy về đúng repo của nó.

## Cần xử lý ngay (trước khi làm tính năng)

1. **Khoá bí mật đã bị công khai.** Repo backend công khai đang chứa `Jwt:SecretKey` và `SePay:ApiKey` trong
   `appsettings.json`, `publish/`, `bin/` và `publish.zip`. Ai có khoá JWT đều tự tạo được token admin, ai có khoá SePay
   đều giả được webhook "đã thanh toán". **Phải đổi cả hai khoá** trên server thật và trong tài khoản SePay. Xoá khỏi repo
   thôi chưa đủ vì chúng vẫn nằm trong lịch sử git.
2. **Phân quyền đang bị tắt.** Phần lớn `[Authorize(Roles = "admin")]` trong backend bị comment. Hiện tại người chưa đăng nhập
   vẫn gọi được: xem/xoá mọi người dùng, duyệt/xoá phòng, xem mọi đơn đặt phòng, huỷ đơn của người khác, xử lý yêu cầu rút
   tiền. Trái với SRS 3c.

## Quyết định nhóm cần đưa ra

| # | Việc | Cần trước | Đề xuất |
|---|------|-----------|---------|
| Q1 | Đổi khoá JWT và SePay trên server thật | Ngày 1 | Người giữ server somee.com và tài khoản SePay làm |
| Q2 | Tài khoản gửi email (SMTP) | Ngày 2 | Gmail riêng cho dự án + App Password |
| Q3 | Nhà cung cấp AI và API key | Ngày 3 | Claude (`claude-sonnet-5-5`); module AI tách riêng nên đổi sang Gemini được |
| Q4 | Cho phép cài .NET 9 SDK và chạy SQL Server bằng Docker trên máy dev | Ngày 1 | **Xong** (cài vào `~/.dotnet`) |
| Q5 | Ai deploy lên somee.com / Vercel và chạy migration trên DB thật | Cuối ngày 3 | Nhóm làm, Claude viết hướng dẫn |
| Q6 | Cách đẩy code: Claude commit vào nhánh local, nhóm push và mở PR, hay cấp quyền push | Ngày 1 | **Xong**: commit ở nhánh local, nhóm push |

## Ngày 1 — Dọn repo, bảo mật, sửa lỗi nhanh

**Backend**
- [x] Dọn repo: xoá `bin/`, `obj/`, `publish/`, `publish.zip`, các file log/lỗi (`build_errors*.txt`, `db_update_*.txt`, …),
      file thử (`tmp_sepay.json`, `bk*_webhook*.json`, `sepay_test.ps1`, `check_tables.cs`). Repo hiện nặng 253 MB.
- [x] Viết lại `.gitignore` bằng UTF-8. File hiện tại là UTF-16 nên git không đọc được, đó là lý do `bin/`, `obj/` bị commit.
- [x] Đưa bí mật ra khỏi `appsettings.json` (dùng biến môi trường / user-secrets), thêm `appsettings.example.json`.
- [x] Bật lại phân quyền (SRS 3c):
  - Chỉ admin: quản lý người dùng, duyệt/ẩn/xoá phòng, xem mọi đơn, tài chính hệ thống, xử lý rút tiền.
  - Đối tác chỉ thao tác trên phòng/đơn thuộc cơ sở của mình (xác nhận, check-in, check-out).
  - Khách chỉ huỷ được đơn của mình khi đơn đang chờ duyệt.
- [x] API công khai kiểm tra phòng trống theo ngày (SRS 2b), để trang tìm kiếm không phải đọc toàn bộ đơn đặt phòng nữa.
- [x] Webhook SePay: kiểm tra số tiền nhận khớp với số tiền cần trả trước khi xác nhận đơn.
- [x] Dựng DB local từ `script.sql` (SQL Server trong Docker), `dotnet build` chạy được.

**Frontend**
- [x] Commit phần dọn dẹp đã làm (xoá file rác, sửa lint, gắn `<Toaster />`).
- [x] Trang tìm kiếm dùng API phòng trống mới (SRS 2b).
- [x] Nối nút "Hủy đặt phòng" ở `my-bookings` với API huỷ (SRS 2c).
- [x] Dashboard Đối tác: sau khi xác nhận đơn thì tải lại bằng `getPartnerBookings()` thay vì API của admin; thêm trạng thái
      đang tải (SRS 2f, 3b).
- [x] Gom các giá trị trạng thái đơn (`pending`, `Pending`, `Chờ xác nhận`, …) về một chỗ.
- [x] Mục "Phòng đề xuất" (tối đa 8 phòng) ở trang tìm kiếm, dùng API `statistics/recommendations` có sẵn (SRS 2b).

**Nghiệm thu ngày 1:** frontend `npm run build` và `npm run lint` không lỗi mới; backend `dotnet build` chạy được; gọi API
admin không có token phải trả 401/403; khách huỷ được đơn chờ duyệt của mình nhưng không huỷ được đơn người khác.

## Ngày 2 — Xác thực, email, hoá đơn, dữ liệu thật

- [x] Đăng nhập bằng email **hoặc** số điện thoại (SRS 2a): backend nhận một trường định danh, frontend đổi ô nhập.
- [x] Quên mật khẩu (SRS 2a): API gửi link đặt lại qua email (mã dùng một lần, hết hạn sau 30 phút), trang "Quên mật khẩu" và
      trang "Đặt mật khẩu mới".
- [x] Dịch vụ email (SRS 2c, 3a): gửi khi tạo đơn, khi đơn được xác nhận, khi đơn bị huỷ, khi thanh toán xong. Gửi qua hàng
      đợi chạy nền để không làm chậm request và đạt mốc dưới 30 giây.
- [x] Hoá đơn PDF (SRS 2d, 3a): backend tạo PDF (tiền phòng, phí dịch vụ, phí dọn dẹp, thuế từ bảng `Booking`) khi đơn hoàn
      thành; nút "Chi tiết hóa đơn" ở `my-bookings` tải file về. Mục tiêu dưới 5 giây.
- [x] Tiện nghi theo từng phòng (SRS 2b): thêm cột tiện nghi cho `Room` (migration), ô chọn trong form của Đối tác, trang chi
      tiết phòng hiển thị dữ liệu thật thay vì 6 mục cố định.
- [x] Đề xuất phòng theo vị trí và lịch sử (SRS 2b): thuật toán dùng toạ độ cơ sở (`Latitude`/`Longitude` đã có), vị trí người
      dùng (nếu cho phép) và lịch sử đặt phòng.
- [x] Thay số liệu giả bằng dữ liệu thật (SRS 2g): trang `admin/revenue`, bảng giao dịch ở `admin/finance`; thêm API doanh thu
      theo tháng nếu cần.
- [x] KPI điểm đánh giá trên dashboard Đối tác (SRS 2f), dùng `Property.AverageRating`.
- [x] Admin "ẩn phòng" thành thao tác riêng, không dùng tạm API từ chối (SRS 2g).

**Nghiệm thu ngày 2:** đăng nhập được bằng số điện thoại; đặt lại mật khẩu qua email hoạt động; đặt một đơn thử thì nhận email
trong 30 giây; đơn hoàn thành tải được PDF; trang admin không còn số liệu năm 2023.

## Ngày 3 — AI Chatbot, hòm thư Đối tác, yêu cầu phi chức năng

- [x] Module AI tách riêng (SRS 2e, 3e): một interface chung cho mô hình ngôn ngữ, cấu hình nhà cung cấp và model qua
      `appsettings`, đổi mô hình không phải sửa code nghiệp vụ.
- [x] API chatbot: trả lời câu hỏi chung và tư vấn phòng dựa trên dữ liệu phòng công khai (tên, giá, thành phố, còn trống);
      phân loại câu hỏi để trả lời luôn hoặc chuyển cho Đối tác / Admin. Không đưa thông tin cá nhân của khách hay đối tác vào
      ngữ cảnh gửi cho AI (SRS 3c).
- [x] Giới hạn thời gian 5 giây; quá hạn hoặc lỗi thì hiện thông báo kèm cách liên hệ trực tiếp (SRS 3a, 3d).
- [x] Hòm thư (SRS 2e): bảng câu hỏi được chuyển tiếp; trang hòm thư cho Đối tác (và Admin) để trả lời; câu trả lời gửi email
      cho khách.
- [x] Khung chat trên các trang công khai; lịch sử chat giữ trong `sessionStorage` để còn sau khi tải lại trang (SRS 3d).
- [x] Thay 64 chỗ `any` ở frontend bằng kiểu cụ thể (SRS 3f).
- [x] Ghi log có cấu trúc cho các thao tác quan trọng ở backend: đặt phòng, thanh toán, rút tiền, lỗi AI (SRS 3f).
- [x] Hướng dẫn deploy: biến môi trường cần đặt, migration cần chạy trên DB thật, thứ tự deploy backend trước frontend.

**Nghiệm thu ngày 3:** chatbot trả lời dưới 5 giây với câu hỏi về phòng; câu hỏi cần chủ nhà xuất hiện trong hòm thư Đối tác
và khách nhận được email trả lời; tắt API key AI thì chatbot hiện thông báo thay thế thay vì lỗi; `npm run lint` không còn
lỗi `no-explicit-any`.

## Cách làm và duyệt

- Mỗi ngày một nhánh trong mỗi repo (`feat/srs-day1`, `feat/srs-day2`, `feat/srs-day3`), mỗi nhóm việc một commit.
- Cuối mỗi ngày Claude gửi tóm tắt: đã xong gì, kiểm tra thế nào, việc gì chuyển sang ngày sau. Nhóm duyệt rồi mới gộp.
- Thay đổi DB đi qua migration của EF Core, không sửa tay trên DB thật.

## Rủi ro

| Rủi ro | Ảnh hưởng | Cách xử lý |
|--------|-----------|------------|
| 3 ngày là sát; ngày 3 nặng nhất | AI hoặc hòm thư chưa xong | Làm chatbot trước, hòm thư sau; phần thay `any` có thể lùi |
| SQL Server chính thức chưa có bản ARM, phải chạy giả lập trên Mac | Chạy chậm hoặc không lên | Dùng Docker với Rosetta; nếu không được thì chạy thử trên DB riêng của nhóm |
| `script.sql` và migration có thể không khớp DB thật | Migration lỗi khi deploy | So sánh schema trước khi chạy; nhóm chạy migration trên bản sao DB trước |
| Bật phân quyền làm vỡ chỗ frontend đang dựa vào API mở | Một số trang lỗi 401/403 | Sửa frontend cùng lúc, kiểm tra từng vai trò |
| Chưa có Q1–Q3 đúng hạn | Bảo mật, email, AI bị chặn | Viết code và test với giá trị giả; cắm khoá thật khi có |
