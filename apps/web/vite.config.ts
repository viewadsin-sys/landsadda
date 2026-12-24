import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// The monorepo root holds the shared .env file. apps/web is two levels down.
const rootDir = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '');
  const port = Number(env.WEB_PORT) || 3000;
  const apiProxyTarget = env.VITE_API_PROXY_TARGET?.trim() || 'http://localhost:4000';

  return {
    envDir: rootDir,
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      port,
      strictPort: true,
      proxy: {
        // Same-origin /api calls in the browser are forwarded to the Express API.
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: '0.0.0.0',
      port,
      strictPort: true,
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      outDir: 'dist/client',
      emptyOutDir: true,
      commonjsOptions: {
        // Workspace packages are linked outside node_modules and compile to CommonJS.
        include: [/node_modules/, /packages[\\/]validation/, /packages[\\/]shared-types/],
      },
    },
  };
});
