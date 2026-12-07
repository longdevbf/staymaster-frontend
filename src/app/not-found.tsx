import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";

/** Trang 404 tiếng Việt, giữ thanh menu và chân trang như các trang công khai khác. */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-6 py-20">
        <div className="max-w-md text-center">
          <p className="text-6xl font-black text-primary">404</p>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Không tìm thấy trang</h1>
          <p className="mt-2 text-slate-500">Đường dẫn có thể đã sai hoặc trang đã được chuyển đi.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-primary/90">
              Về trang chủ
            </Link>
            <Link href="/discovery" className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
              Tìm phòng
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
