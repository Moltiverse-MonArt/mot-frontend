import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'https://api.ministry-of-truth.site/api/:path*',
      },
      {
        source: '/health',
        destination: 'https://api.ministry-of-truth.site/health',
      },
    ];
  },
};

export default nextConfig;
