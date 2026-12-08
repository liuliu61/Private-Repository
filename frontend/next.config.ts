import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 页面 HTML 不允许长缓存：否则部署后浏览器仍引用旧的 CSS chunk，
  // 会出现「新样式没生效、页面白字」的假故障（线上曾出现 x-nextjs-cache HIT + s-maxage=1 年）。
  async headers() {
    return [
      {
        source: '/((?!_next/static|_next/image|favicon.ico).*)',
        headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }],
      },
    ];
  },
};

export default nextConfig;
