import type { NextConfig } from 'next';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://mot-backend-phoonil0927s-projects.vercel.app';

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${API_URL}/api/:path*`,
      },
      {
        source: '/health',
        destination: `${API_URL}/health`,
      },
    ];
  },
};

export default nextConfig;
