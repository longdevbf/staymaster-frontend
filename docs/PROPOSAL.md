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

## Cần nhóm quyết định

- Mô hình kinh doanh hiển thị cho chủ nhà: thu phí dịch vụ 10% từ khách như hiện tại, hay có gói thuê bao như trang chủ
  đang quảng cáo? (ảnh hưởng A1, D5)
- Thời gian giữ phòng cho đơn chưa thanh toán (đề xuất 30 phút). (B2)
- Có cần giao diện điện thoại ở đợt này không. (A6)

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
