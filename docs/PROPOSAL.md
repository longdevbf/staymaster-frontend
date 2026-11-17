# Đề xuất cải thiện giao diện và chức năng StayMaster

Cách làm: xoá DB local, seed lại bộ dữ liệu mẫu tiếng Việt có ảnh, rồi dùng Chrome đi qua 24 trang với 3 vai trò
(khách, chủ nhà, admin): chụp từng trang, lọc chữ tiếng Anh còn sót và ghi lại chỗ còn thiếu hoặc gây hiểu lầm.
Mức công sức: **S** ≈ vài giờ, **M** ≈ 1 ngày, **L** ≈ 2–3 ngày. Ưu tiên: **P1** nên làm ngay, **P2** nên có, **P3** để sau.

## Đã làm trong đợt này

- Lệnh seed dữ liệu mẫu (`backend/Data/DemoSeeder.cs`, xem cuối file).
- Thẻ `<html lang="vi">`, tiêu đề và mô tả trang bằng tiếng Việt (trước là "Business Dashboard").
- Bộ lọc thành phố lấy từ dữ liệu thật thay vì 8 thành phố viết cứng; nút "All" đổi thành "Tất cả".
- Ảnh đại diện hiển thị được ở mọi nơi (trước bị 404 vì không đi qua `getImageUrl`).
- Thư viện ảnh trang phòng: không lặp ảnh chính, không chèn ảnh stock không phải của phòng.

Sau đợt này, chữ hiển thị trên các trang đã là tiếng Việt. Chữ tiếng Anh duy nhất còn lại là tên icon (`dashboard`,
`search`...), vốn được font icon vẽ thành hình (xem mục C3).

## Trạng thái — 17/11/2026: đã làm toàn bộ A1–A6, B1–B10, C1–C9, D1–D6

Nhánh `feat/round1` (cả frontend và backend, chưa push). Kiểm thử: `backend/scripts/smoke_test.py` (API, tất cả qua)
và một bài test trình duyệt 37 bước qua 3 vai trò (đặt phòng → QR → tự xác nhận → check-in/out → đánh giá → chủ nhà
trả lời → admin ẩn/hiện; khoá tài khoản; từ chối phòng kèm lý do; rút tiền...), tất cả qua. 25 trang đã kiểm tra ở
màn hình 375 px, không trang nào tràn ngang.

**Lỗi tìm thấy khi rà lại và đã sửa**

| Lỗi | Đã sửa |
|-----|--------|
| Chủ nhà được cộng cả 10% phí dịch vụ vào số dư (StayMaster không thu được gì) | Chủ nhà nhận `tổng − phí dịch vụ`; admin thấy "Phí dịch vụ đã thu" |
| Check-in được cả đơn còn vài tháng nữa mới tới ngày | Chỉ check-in từ ngày nhận phòng tới trước ngày trả phòng (theo giờ Việt Nam) |
| Trang phòng ghi "Phí dịch vụ 0 VND", tổng tạm tính thiếu phí và thuế | Báo giá lấy từ API, đủ phí, thuế, giá cuối tuần |
| Tải lại trang thanh toán là mất mã QR; đơn chưa trả tiền không thanh toán tiếp được | `?bookingId=` mở lại đơn; nút "Thanh toán" trong Đơn của tôi |
| Đơn chưa thanh toán giữ phòng mãi | Tự huỷ sau 30 phút (sửa được), tiền về trễ thì khôi phục đơn nếu phòng còn trống |
| "Gợi ý gần tôi" im lặng khi bị từ chối quyền vị trí | Báo rõ lý do (bị chặn / hết thời gian / không xác định được) |
| Chặn rút tiền nếu chưa tải ảnh chứng từ (2 bước) dù API cho dùng mã giao dịch | Ảnh tự tải lên khi chọn; chỉ cần ảnh hoặc mã giao dịch |

**Đã làm theo đề xuất** (chi tiết từng mục ở bảng bên dưới)

- Chung: trang chủ cho khách (A1), định dạng tiền/ngày thống nhất (A2), hộp xác nhận thay `alert()/confirm()` (A3),
  footer + trang Liên hệ, Chính sách huỷ, Điều khoản, Quyền riêng tư, Câu hỏi thường gặp (A4), ô tìm kiếm và chuông
  thông báo trên đầu trang (A5), menu thu gọn và rà giao diện điện thoại (A6).
- Khách: đánh giá (B1), giữ phòng 30 phút có đếm ngược (B2), lịch làm mờ ngày đã kín (B3), lọc số khách / tiện nghi,
  sắp xếp, phân trang, lọc nằm trên URL (B4), bản đồ OpenStreetMap ở trang phòng và trang tìm kiếm (B5), phòng yêu thích
  (B6), tiện nghi thật trên thẻ phòng (B7), chia sẻ (B8), tải ảnh đại diện (B9), trang chi tiết đơn (B10).
- Chủ nhà: thông báo trong app (C1), hồ sơ cơ sở có chọn vị trí trên bản đồ và giờ nhận/trả phòng (C2), font icon tự
  host (C3), quản lý từng ảnh phòng (C4), báo cáo doanh thu theo tháng + xuất CSV (C5), lịch phòng × ngày và chặn ngày
  (C6), giá cuối tuần T6–T7 (C7), trả lời đánh giá (C8), trang Trợ giúp viết lại (C9).
- Admin: khối "Cần xử lý" (D1), khoá / mở khoá tài khoản, tìm, lọc, phân trang (D2), xem trước phòng và từ chối kèm
  lý do (D3), trang Quản lý đơn (D4), trang Cấu hình phí / thuế / thời gian giữ phòng / liên hệ hỗ trợ (D5), ẩn đánh giá
  vi phạm (D6).

**Quyết định (chủ dự án đã duyệt ngày 17/11/2026)**

- Mô hình thu tiền: giữ phí dịch vụ 10% thu từ khách, bỏ bảng giá thuê bao trên trang chủ. Thuế 5% đi cùng tiền phòng
  về chủ nhà.
- Giữ phòng 30 phút cho đơn chưa thanh toán (đổi trong trang Cấu hình).
- Có làm giao diện điện thoại ở mức "dùng được" (menu thu gọn, không tràn ngang); chưa thiết kế riêng cho điện thoại.
- Giá cuối tuần áp dụng cho đêm thứ Sáu và thứ Bảy.

## A. Chung — "thuần Việt" và nhất quán

| # | Hiện tại | Đề xuất | Công sức | Ưu tiên |
|---|----------|---------|----------|---------|
| A1 | Trang chủ là trang quảng cáo phần mềm cho chủ nhà: bảng giá "29 VND/tháng", số liệu bịa ("2.500+ nhà nghỉ", "4.9/5"), tính năng không có, nút "Bắt đầu miễn phí" / "Xem giới thiệu" không làm gì. Khách đặt phòng vào đây đầu tiên | Trang chủ cho **khách**: ô tìm kiếm lớn (điểm đến, ngày, số khách), điểm đến nổi bật (lấy từ dữ liệu), phòng gợi ý, đánh giá nổi bật; một khối nhỏ "Bạn là chủ nhà?" dẫn tới đăng ký đối tác. Bỏ bảng giá và số liệu bịa | M | P1 |
| A2 | Tiền ghi lẫn "VND", "đ", "Đ/ĐÊM"; nhiều nhãn chữ IN HOA giãn chữ khó đọc với tiếng Việt có dấu | Một hàm `formatVnd()` chung (`1.450.000 đ`), một hàm định dạng ngày; giảm chữ in hoa ở nhãn | S | P1 |
| A3 | 35 chỗ dùng `alert()` / `confirm()` của trình duyệt ở 11 file | Toast cho thông báo, hộp xác nhận tự làm cho thao tác xoá/huỷ | S | P2 |
| A4 | Footer: 11 link `href="#"`, ô đăng ký bản tin không làm gì, "© 2024 StayMaster Inc." | Trang thật cho Chính sách huỷ / Điều khoản / Liên hệ; bỏ ô bản tin nếu không dùng | S | P2 |
| A5 | Ô tìm kiếm và chuông thông báo trên đầu trang quản trị không làm gì (chuông luôn có chấm đỏ) | Tìm theo mã đơn / tên khách / tên phòng; chuông nối với thông báo trong app (C1) | M | P2 |
| A6 | Chỉ tối ưu cho máy tính (theo SRS); khách đặt phòng chủ yếu dùng điện thoại | Rà lại các trang công khai ở màn hình 375 px | M | P2 |

## B. Khách hàng

| # | Hiện tại | Đề xuất | Công sức | Ưu tiên |
|---|----------|---------|----------|---------|
| B1 | DB có đánh giá (48 trong dữ liệu mẫu) nhưng trang phòng **không hiển thị**; khách không viết được đánh giá | Mục "Đánh giá" trên trang phòng (điểm trung bình, phân bố sao, bình luận); nút "Viết đánh giá" cho đơn đã hoàn thành (một đánh giá mỗi đơn) | M | P1 |
| B2 | Đơn "Chờ duyệt" chưa thanh toán giữ phòng **vô thời hạn**: người khác không đặt được ngày đó | Tự huỷ đơn chưa thanh toán sau 30 phút (job nền), có đếm ngược trên trang thanh toán | S | P1 |
| B3 | Chọn ngày xong mới biết phòng kín | Lịch chọn ngày làm mờ các ngày đã có người đặt | M | P2 |
| B4 | Bộ lọc chỉ có giá, loại phòng, thành phố; không sắp xếp; nút "Khám phá thêm phòng" không làm gì | Lọc theo số khách và tiện nghi; sắp xếp theo giá / đánh giá; phân trang thật | M | P2 |
| B5 | Có toạ độ cơ sở nhưng không có bản đồ | Bản đồ trên trang phòng và chế độ xem bản đồ ở trang tìm kiếm (OpenStreetMap, không cần API key) | M | P2 |
| B6 | Nút "Lưu lại" (tim) không làm gì; bảng `yeu_thich` có sẵn trong DB | Danh sách yêu thích trong hồ sơ | S | P2 |
| B7 | Thẻ phòng ở trang tìm kiếm luôn hiện icon Wifi + máy lạnh cố định | Hiện 3 tiện nghi thật của phòng | S | P2 |
| B8 | Nút "Chia sẻ" không làm gì | Chia sẻ / sao chép link phòng | S | P3 |
| B9 | Ảnh đại diện phải dán link ảnh | Tải ảnh lên (API upload đã có) | S | P3 |
| B10 | "Đơn của tôi" không xem được chi tiết đơn | Chi tiết đơn: địa chỉ + chỉ đường, giờ nhận/trả phòng, nhắn chủ nhà | S | P2 |

## C. Chủ nhà (đối tác)

| # | Hiện tại | Đề xuất | Công sức | Ưu tiên |
|---|----------|---------|----------|---------|
| C1 | Không có thông báo trong app; đơn mới chỉ thấy khi tự mở dashboard | Thông báo trong app (bảng `thong_bao` có sẵn) cho đơn mới, đơn huỷ, tin nhắn khách, rút tiền được duyệt; dùng chung cho cả 3 vai trò | M | P1 |
| C2 | Đăng ký xong, cơ sở có địa chỉ "Chưa cập nhật" và toạ độ 0,0 → không hiện đúng trong tìm kiếm và đề xuất theo vị trí | Hướng dẫn hoàn thiện hồ sơ cơ sở: địa chỉ, chọn vị trí trên bản đồ, ảnh, giờ nhận/trả phòng | M | P1 |
| C3 | Icon là font chữ: nếu font Google không tải được, tên icon tiếng Anh hiện ra | Tự host font icon hoặc chuyển dần sang `lucide-react` (đã cài) | S | P2 |
| C4 | Ảnh phòng chỉ thay được cả bộ | Thêm / xoá từng ảnh, chọn ảnh chính, sắp xếp | M | P2 |
| C5 | Không có báo cáo doanh thu theo tháng cho đối tác (admin có) | Dùng lại biểu đồ của admin, lọc theo cơ sở | S | P2 |
| C6 | Không có lịch tổng quan | Lịch theo phòng × ngày: ai ở, ngày trống; chặn ngày bảo trì | L | P3 |
| C7 | Giá cố định mỗi đêm | Giá cuối tuần / mùa cao điểm | L | P3 |
| C8 | Không trả lời được đánh giá | Chủ nhà trả lời công khai dưới đánh giá | M | P3 |
| C9 | Trang Trợ giúp là nội dung mẫu, các bài viết không mở được | Viết vài bài thật (đăng phòng, nhận tiền, huỷ đơn) | S | P3 |

## D. Admin

| # | Hiện tại | Đề xuất | Công sức | Ưu tiên |
|---|----------|---------|----------|---------|
| D1 | Dashboard chỉ có số tổng, không biết việc gì đang chờ | Khối "Cần xử lý": phòng chờ duyệt, yêu cầu rút tiền chờ duyệt, yêu cầu hỗ trợ chưa trả lời, đăng nhập sai bất thường — bấm vào là tới đúng trang | S | P1 |
| D2 | Chỉ có **xoá cứng** người dùng (mất lịch sử đơn); không tìm kiếm, không lọc, không phân trang | Khoá / mở khoá tài khoản (cột `trang_thai` có sẵn), tìm theo tên / email / SĐT, lọc theo vai trò, phân trang | M | P1 |
| D3 | Duyệt phòng chỉ thấy tên + giá trong bảng | Xem trước như khách thấy (ảnh, tiện nghi, mô tả); từ chối kèm lý do, báo cho đối tác | M | P2 |
| D4 | Không có trang quản lý đơn toàn hệ thống | Danh sách đơn có lọc theo trạng thái / ngày / cơ sở, xem chi tiết, huỷ hộ khi khiếu nại | M | P2 |
| D5 | Phí dịch vụ 10% và thuế 5% viết cứng ở cả frontend và backend | Trang cấu hình hệ thống (phí, thuế, email hỗ trợ, tài khoản nhận tiền) | M | P3 |
| D6 | Không kiểm duyệt được đánh giá | Ẩn đánh giá vi phạm | S | P3 |

## Lộ trình đề xuất

1. **Đợt 1 (P1, ~3 ngày):** A1 trang chủ cho khách, A2 định dạng thống nhất, B1 đánh giá, B2 tự huỷ đơn chưa thanh toán,
   C1 thông báo trong app, C2 hoàn thiện hồ sơ cơ sở, D1 việc cần xử lý, D2 khoá người dùng.
2. **Đợt 2 (P2, ~4–5 ngày):** bản đồ, lịch ngày trống, lọc / sắp xếp, yêu thích, chi tiết đơn, quản lý ảnh phòng,
   báo cáo doanh thu cho đối tác, quản lý đơn và duyệt phòng chi tiết cho admin, toast thay `alert()`, rà giao diện điện thoại.
3. **Đợt 3 (P3):** lịch đối tác, giá linh hoạt, trả lời / kiểm duyệt đánh giá, cấu hình hệ thống, trang Trợ giúp.

## Còn mở

- Hoàn tiền khi huỷ đơn đã thanh toán vẫn làm tay (admin nhận thông báo "Cần hoàn tiền"); chưa nối API hoàn tiền.
- File CSV dùng dấu phẩy: Excel cài đặt vùng Việt Nam có thể dồn vào một cột (Google Sheets và Excel tiếng Anh mở đúng).
- Ảnh bản đồ lấy trực tiếp từ máy chủ OpenStreetMap (miễn phí, giới hạn lưu lượng); nếu lượng truy cập lớn nên chuyển
  sang nhà cung cấp tile có key.

## Dữ liệu mẫu

```bash
cd backend
ASPNETCORE_ENVIRONMENT=Development dotnet run -- --seed-demo   # xoá sạch DB rồi seed lại, ~10 giây
```

Chỉ chạy được khi `ASPNETCORE_ENVIRONMENT=Development`. **Không chạy trên DB thật**: lệnh xoá toàn bộ dữ liệu.

| Vai trò | Tài khoản | Mật khẩu |
|---------|-----------|----------|
| Admin | `admin@staymaster.vn` | `Admin@123` |
| Chủ nhà (Khách sạn Phố Cổ Hoàn Kiếm) | `chunha@test.local` | `Test123!` |
| Chủ nhà khác (12 cơ sở) | ví dụ `mykhe.resort@demo.vn`, `sapa.lodge@demo.vn` | `Demo@123` |
| Khách (có đủ đơn chờ duyệt / đã xác nhận / hoàn thành) | `khach@test.local` | `Test123!` |
| Khách khác | ví dụ `nguyen.van.an@demo.vn` | `Demo@123` |

Nội dung: 13 cơ sở ở 12 thành phố, 32 phòng (5 ảnh mỗi phòng, tiện nghi thật, 2 phòng chờ duyệt, 1 ẩn, 1 bị từ chối),
102 đơn trải 12 tháng ở đủ trạng thái, khoảng 50 đánh giá, yêu cầu rút tiền đã trả / đang chờ, 5 cuộc trò chuyện.
Ảnh lấy từ bộ ảnh minh hoạ trong thiết kế gốc của dự án, lưu ở `backend/wwwroot/demo/`.
