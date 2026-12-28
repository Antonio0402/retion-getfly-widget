import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    const iframeCsp =
      "frame-ancestors 'self' https://chat.retion.ai https://*.retion.ai https://*.botbanhang.vn";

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
