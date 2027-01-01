const backend = (process.env.TIKSWAP_API_URL || 'http://127.0.0.1:5050').replace(/\/$/, '');

export default {
  experimental: { cpus: 1 },
  async rewrites() {
    return ['api', 'uploads'].map(prefix => ({
      source: `/${prefix}/:path*`,
      destination: `${backend}/${prefix}/:path*`,
    }));
  },
  async redirects() {
    return ['profile', 'detail', 'reset-password'].map(view => ({
      source: '/' + view, destination: '/?view=' + view, permanent: false,
    }));
  },
};
