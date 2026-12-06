import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Bản chạy độc lập (.next/standalone) cho Docker; Vercel bỏ qua tuỳ chọn này
  output: "standalone",
};

export default nextConfig;
