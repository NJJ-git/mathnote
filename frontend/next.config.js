/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Docker standalone 빌드 (프로덕션 컨테이너 최적화)
  output: 'standalone',
};
module.exports = nextConfig;
