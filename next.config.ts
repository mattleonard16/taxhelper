import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable tree-shaking for large icon/utility libraries
  experimental: {
    optimizePackageImports: ["recharts", "lucide-react", "date-fns"],
  },
  // Modern image formats for better compression
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
