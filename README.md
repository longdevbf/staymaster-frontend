# StayMaster — Frontend

Frontend cho hệ thống đặt phòng nhà nghỉ / khách sạn StayMaster. Ba nhóm người dùng:

- **Khách hàng** (`customer`): tìm phòng, đặt phòng, thanh toán, xem lịch sử đặt phòng.
- **Đối tác** (`partner`): quản lý nhà nghỉ, phòng, check-in/check-out, doanh thu và rút tiền.
- **Quản trị** (`admin`): duyệt phòng, quản lý người dùng, tài chính toàn hệ thống.

Stack: Next.js 16 (App Router, Turbopack, React Compiler), React 19, TypeScript, Tailwind CSS v4.

## Chạy dự án

Yêu cầu Node.js 20 trở lên.

```bash
npm install
cp .env.example .env.local   # sửa NEXT_PUBLIC_API_URL nếu dùng backend khác
npm run dev                  # http://localhost:8081
```

| Lệnh            | Việc làm                         |
| --------------- | -------------------------------- |
| `npm run dev`   | Dev server ở cổng 8081           |
| `npm run build` | Build production                 |
| `npm run start` | Chạy bản build                   |
| `npm run lint`  | ESLint                           |

## Biến môi trường

| Biến                    | Ý nghĩa                                                             |
| ----------------------- | ------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`   | URL backend, gồm hậu tố `/api`. Mặc định `https://staymaster.somee.com/api` |
| `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_SUPPORT_PHONE` | Liên hệ hỗ trợ trên trang Quên mật khẩu, Liên hệ (tuỳ chọn) |
| `NEXT_PUBLIC_DEV_TOKEN` | Chỉ dùng khi dev: token gửi kèm khi chưa đăng nhập. Không đặt ở production. |

## Chạy bằng Docker (VPS)

```bash
cp .env.example .env    # NEXT_PUBLIC_API_URL, WEB_PORT
docker compose up -d --build   # http://127.0.0.1:${WEB_PORT}, đặt nginx/Caddy phía trước để có https
```

Biến `NEXT_PUBLIC_*` được gắn lúc build: đổi `.env` thì phải build lại. Chi tiết: `DEPLOY.md` của repo backend.

## Cấu trúc

```
src/
├── app/
│   ├── (public)/        # Trang cho khách: /, /discovery, /rooms/[id], /booking/payment,
│   │                    #   /login, /profile, /my-bookings
│   ├── (dashboard)/
│   │   ├── admin/       # /admin/dashboard, users, listings, finance, revenue
│   │   └── business/    # /business/dashboard, checkin-out, listings, guesthouse/[id],
│   │                    #   payments, settings, help
│   ├── layout.tsx       # Layout gốc (font, Toaster)
│   └── globals.css      # Theme Tailwind (màu, font)
├── components/
│   ├── auth/AuthGuard.tsx   # Chặn trang theo đăng nhập và vai trò
│   └── layout/              # Header, Sidebar, PublicHeader, PublicFooter
├── hooks/useAuth.ts     # Đọc user từ localStorage, logout, cập nhật profile
├── lib/
│   ├── api-client.ts    # fetchClient: gắn token, parse JSON, ném ApiError
│   └── image-utils.ts   # Chuẩn hoá URL ảnh trả về từ backend
├── services/            # Mỗi file bọc một nhóm endpoint backend
└── types/api.ts         # Kiểu dữ liệu request/response
```

Đăng nhập lưu `access_token` và `user` trong `localStorage`; `fetchClient` tự gắn header `Authorization: Bearer <token>`.
