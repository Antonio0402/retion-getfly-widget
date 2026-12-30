import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    const iframeCsp =
      "frame-ancestors 'self' https://retion.ai https://*.retion.ai https://botbanhang.vn https://*.botbanhang.vn";

    return [
      {
        source: '/widget/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: iframeCsp,
          },
        ],
      },
      {
        source: '/oauth/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: iframeCsp,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
