/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Externalize packages that use WASM so they're loaded from node_modules
  experimental: {
    serverComponentsExternalPackages: [
      '@emurgo/cardano-serialization-lib-nodejs',
      'bip39',
    ],
  },

  webpack: (config, { isServer }) => {
    // Enable async WebAssembly support
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      topLevelAwait: true,
      layers: true,
    };

    // Fix for some node modules on client side
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }

    return config;
  },
};

module.exports = nextConfig;
