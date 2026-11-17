export default function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      <main className="flex-1">
        {/* Hero Section */}
        <section id="features" className="container mx-auto px-6 py-16 lg:px-12 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="flex flex-col gap-8 max-w-2xl">
              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse"></span>
                Mới: Check-in tự động thông minh
              </div>
              <h1 className="text-5xl font-extrabold leading-[1.1] tracking-tight text-slate-900 lg:text-6xl">
                Quản lý nhà nghỉ thật nhẹ nhàng cùng <span className="text-primary">StayMaster</span>
              </h1>
              <p className="text-lg leading-relaxed text-slate-600">
                Nền tảng tất cả trong một để quản lý đặt phòng, khách và vận hành cho cơ sở lưu trú ở mọi quy mô. Công việc gọn gàng hơn, để bạn tập trung vào điều quan trọng nhất: khách của bạn.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <button className="flex items-center justify-center gap-2 h-14 px-8 bg-primary text-white rounded-xl font-bold text-lg hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl shadow-primary/25">
                  Bắt đầu miễn phí
                  <span className="material-symbols-outlined">arrow_forward</span>
                </button>
                <button className="flex items-center justify-center gap-2 h-14 px-8 border-2 border-slate-200 text-slate-700 rounded-xl font-bold text-lg hover:bg-slate-50 transition-all">
                  Xem giới thiệu
                </button>
              </div>
            </div>

            <div className="relative group">
              <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-primary to-blue-400 opacity-20 blur-xl group-hover:opacity-30 transition-opacity"></div>
              <div className="relative aspect-video w-full rounded-2xl bg-slate-200 overflow-hidden shadow-2xl border border-slate-200">
                <img className="h-full w-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDq3Lc0OVLyBQ9xpdN0QpwLXqS2LIpSXvmF8EPsbqW065oNPGBfu3UdBW-AY9GjsN6v0wI8_ogzmHbcLmzsjW6QYVcEwp3AIDMkw49FEazvBKCJACVIoaBgdjx40adKek-ARQi75of_gGwuA2EzsnPBRIX4pdkPn2QvrFHFvDub_kP1WSgyRnYou2Ko7Ax1GKPflXxSwOdrdkkak4OzKGTLQl_kWcb9djgHUg7JkOarvvkSLq0hCB2TEkXq9emLJDMBrS14oxeSMGLl" alt="Hình minh họa khách sạn" />
              </div>
            </div>
          </div>
        </section>

        {/* Value Proposition Section */}
        <section id="solutions" className="bg-white py-20 border-y border-slate-200">
          <div className="container mx-auto px-6 lg:px-12">
            <div className="max-w-3xl mb-16">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl mb-4">
                Giải pháp cho từng đối tượng
              </h2>
              <p className="text-lg text-slate-600">
                StayMaster có công cụ riêng cho từng bên trong ngành lưu trú, để ai cũng có trải nghiệm suôn sẻ.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* For Admins */}
              <div className="flex flex-col p-8 rounded-2xl bg-background-light border border-slate-200 hover:border-primary/50 transition-colors group">
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all">
                  <span className="material-symbols-outlined text-3xl">admin_panel_settings</span>
                </div>
                <h3 className="text-xl font-bold mb-3 text-slate-900">Cho quản trị viên</h3>
                <p className="text-slate-600 leading-relaxed">
                  Nắm toàn bộ hệ thống với báo cáo chi tiết và quyền kiểm soát toàn diện. Quản lý nhiều cơ sở lưu trú trên cùng một trang.
                </p>
              </div>

              {/* For Businesses */}
              <div className="flex flex-col p-8 rounded-2xl bg-background-light border border-slate-200 hover:border-primary/50 transition-colors group">
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all">
                  <span className="material-symbols-outlined text-3xl">analytics</span>
                </div>
                <h3 className="text-xl font-bold mb-3 text-slate-900">Cho chủ cơ sở lưu trú</h3>
                <p className="text-slate-600 leading-relaxed">
                  Tự động hóa đặt phòng, quản lý công việc của nhân viên và tăng doanh thu với công cụ marketing và thanh toán tích hợp sẵn.
                </p>
              </div>

              {/* For Customers */}
              <div className="flex flex-col p-8 rounded-2xl bg-background-light border border-slate-200 hover:border-primary/50 transition-colors group">
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all">
                  <span className="material-symbols-outlined text-3xl">person_celebrate</span>
                </div>
                <h3 className="text-xl font-bold mb-3 text-slate-900">Cho khách hàng</h3>
                <p className="text-slate-600 leading-relaxed">
                  Đặt phòng dễ dàng, cập nhật tức thì, chìa khóa trên điện thoại và ưu đãi thành viên riêng cho mỗi kỳ nghỉ.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="container mx-auto px-6 py-20 lg:px-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="flex flex-col items-center justify-center p-8 text-center bg-primary/5 rounded-2xl">
              <div className="text-4xl font-extrabold text-primary mb-2">2,500+</div>
              <div className="text-sm font-semibold uppercase tracking-wider text-slate-500">Nhà nghỉ đang hoạt động</div>
            </div>
            <div className="flex flex-col items-center justify-center p-8 text-center bg-primary/5 rounded-2xl">
              <div className="text-4xl font-extrabold text-primary mb-2">150k+</div>
              <div className="text-sm font-semibold uppercase tracking-wider text-slate-500">Lượt đặt phòng mỗi tháng</div>
            </div>
            <div className="flex flex-col items-center justify-center p-8 text-center bg-primary/5 rounded-2xl">
              <div className="text-4xl font-extrabold text-primary mb-2">4.9/5</div>
              <div className="text-sm font-semibold uppercase tracking-wider text-slate-500">Đánh giá của khách</div>
            </div>
            <div className="flex flex-col items-center justify-center p-8 text-center bg-primary/5 rounded-2xl">
              <div className="text-4xl font-extrabold text-primary mb-2">99.9%</div>
              <div className="text-sm font-semibold uppercase tracking-wider text-slate-500">Thời gian hoạt động ổn định</div>
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="container mx-auto px-6 py-20 lg:px-12 bg-white rounded-3xl mb-20">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4 text-slate-900">Bảng giá đơn giản, minh bạch</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">Chọn gói phù hợp với quy mô của bạn. Không phí ẩn, hủy bất cứ lúc nào.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Starter */}
            <div className="flex flex-col p-8 rounded-3xl border border-slate-200 hover:shadow-xl transition-shadow bg-background-light">
              <div className="mb-8">
                <h3 className="text-xl font-bold text-slate-900">Cơ bản</h3>
                <div className="mt-4 flex items-baseline">
                  <span className="text-4xl font-black tracking-tight text-slate-900">29 VND</span>
                  <span className="ml-1 text-slate-500">/tháng</span>
                </div>
              </div>
              <button className="w-full py-3 px-6 rounded-xl font-bold bg-slate-200 text-slate-900 hover:bg-slate-300 transition-colors mb-8">
                Dùng thử miễn phí
              </button>
              <ul className="flex-1 space-y-4">
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Tối đa 5 phòng
                </li>
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Thống kê cơ bản
                </li>
                <li className="flex items-center gap-3 text-sm text-slate-400 line-through">
                  <span className="material-symbols-outlined text-slate-400 text-sm">cancel</span>
                  Công cụ marketing
                </li>
              </ul>
            </div>

            {/* Professional */}
            <div className="flex flex-col p-8 rounded-3xl border-2 border-primary ring-4 ring-primary/10 shadow-2xl bg-background-light relative overflow-hidden">
              <div className="absolute top-4 right-4 bg-primary text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">Phổ biến</div>
              <div className="mb-8">
                <h3 className="text-xl font-bold text-slate-900">Chuyên nghiệp</h3>
                <div className="mt-4 flex items-baseline">
                  <span className="text-4xl font-black tracking-tight text-primary">79 VND</span>
                  <span className="ml-1 text-slate-500">/tháng</span>
                </div>
              </div>
              <button className="w-full py-3 px-6 rounded-xl font-bold bg-primary text-white hover:bg-primary/90 transition-all shadow-lg shadow-primary/30 mb-8">
                Bắt đầu ngay
              </button>
              <ul className="flex-1 space-y-4">
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Không giới hạn số phòng
                </li>
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Báo cáo nâng cao
                </li>
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Công cụ marketing
                </li>
              </ul>
            </div>

            {/* Enterprise */}
            <div className="flex flex-col p-8 rounded-3xl border border-slate-200 hover:shadow-xl transition-shadow bg-background-light">
              <div className="mb-8">
                <h3 className="text-xl font-bold text-slate-900">Doanh nghiệp</h3>
                <div className="mt-4 flex items-baseline">
                  <span className="text-4xl font-black tracking-tight text-slate-900">199 VND</span>
                  <span className="ml-1 text-slate-500">/tháng</span>
                </div>
              </div>
              <button className="w-full py-3 px-6 rounded-xl font-bold bg-slate-200 text-slate-900 hover:bg-slate-300 transition-colors mb-8">
                Liên hệ tư vấn
              </button>
              <ul className="flex-1 space-y-4">
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Nhiều chi nhánh
                </li>
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Người hỗ trợ riêng
                </li>
                <li className="flex items-center gap-3 text-sm text-slate-700">
                  <span className="material-symbols-outlined text-primary text-sm">check_circle</span>
                  Tích hợp theo yêu cầu
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
