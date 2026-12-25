import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function servePublicDirIndex(): Plugin {
  return {
    name: 'serve-public-dir-index',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const rawUrl = req.url ?? '/';
        const [pathname, search = ''] = rawUrl.split('?');
        if (pathname && pathname !== '/' && pathname.endsWith('/') && !pathname.includes('..')) {
          const publicRoot = path.resolve(server.config.publicDir);
          const candidate = path.resolve(publicRoot, `.${pathname}index.html`);
          if (candidate.startsWith(publicRoot + path.sep) && fs.existsSync(candidate)) {
            req.url = `${pathname}index.html${search ? `?${search}` : ''}`;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [servePublicDirIndex(), react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
});
