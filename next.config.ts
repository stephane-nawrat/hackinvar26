import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Développement uniquement : autorise un téléphone du même Wi-Fi (adresse 192.168.x.x) à utiliser le serveur
  // `npm run dev`. Sans effet sur la version déployée.
  allowedDevOrigins: ["192.168.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
