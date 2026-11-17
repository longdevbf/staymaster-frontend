import type { Metadata } from "next";
import { Toaster } from "react-hot-toast";
// Font icon tự host (trước tải từ Google Fonts: mất mạng là hiện chữ tiếng Anh như "search", "dashboard")
import "material-symbols/outlined.css";
import "./globals.css";
import { DialogHost } from "@/components/ui/dialog";

export const metadata: Metadata = {
  title: "StayMaster — Đặt phòng nhà nghỉ, khách sạn",
  description: "Tìm và đặt phòng nhà nghỉ, khách sạn, homestay trên khắp Việt Nam. Thanh toán VietQR, xác nhận tự động.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="light">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200;300;400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-background-light text-slate-900 antialiased min-h-screen font-sans">
        {children}
        <Toaster position="top-right" />
        <DialogHost />
      </body>
    </html>
  );
}
