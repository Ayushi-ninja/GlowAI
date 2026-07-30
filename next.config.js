const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Strict Mode double-mount can blank WebGL canvases in R3F during local dev
  reactStrictMode: false,
  experimental: {
    serverComponentsExternalPackages: ["pdfkit", "canvas"],
  },
  transpilePackages: ["three", "@react-three/fiber", "@react-three/drei", "@react-three/postprocessing"],
  webpack: (config) => {
    // Ensure @/* resolves even if tsconfig.json is missing from the deploy checkout
    config.resolve.alias = {
      ...config.resolve.alias,
      "@": path.resolve(__dirname, "src"),
    };
    // face-api.js pulls node-fetch / fs stubs — keep client bundle happy
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      encoding: false,
      path: false,
      crypto: false,
    };
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
        pathname: '/storage/v1/object/**',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.in',
        pathname: '/storage/v1/object/**',
      },
      {
        protocol: 'https',
        hostname: '**.s3.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: '**.s3.*.amazonaws.com',
      },
    ],
  },
};

module.exports = nextConfig;
