/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // SEO/производительность: оптимизация изображений
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  async rewrites() {
    // Цель прокси для /api. На Vercel задайте API_PROXY_TARGET = URL бэкенда,
    // а NEXT_PUBLIC_API_URL оставьте пустым — тогда фронт ходит к API
    // относительным путём (same-origin), и httpOnly-cookie работают между доменами.
    const target = process.env.API_PROXY_TARGET || process.env.NEXT_PUBLIC_API_URL;
    return target ? [{ source: '/api/:path*', destination: `${target}/api/:path*` }] : [];
  },
};
module.exports = nextConfig;
