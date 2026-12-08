import { fileURLToPath } from 'node:url';

// The browser talks only to Next.js (localhost:5173). Next forwards every /api request to Express, so the
// HttpOnly auth cookie stays same-origin and no CORS configuration is needed while developing.
// (Port 5173 is kept so the Google OAuth redirect URI and the server's CLIENT_ORIGIN stay unchanged.)
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:5000';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // client/ is the Next.js app (the repo root also has a package-lock.json for the dev runner).
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  // Express answers /api with and without a trailing slash; keep URLs exactly as the client sends them.
  skipTrailingSlashRedirect: true,
  // Don't write AGENTS.md (notes for AI coding tools) into the project on every `next dev`.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiTarget}/api/:path*` }];
  },
};

export default nextConfig;
