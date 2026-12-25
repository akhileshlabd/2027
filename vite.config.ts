import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const siteConfigPath = path.resolve(process.cwd(), 'site.config.json');
const siteConfig = JSON.parse(fs.readFileSync(siteConfigPath, 'utf8')) as {
  domain: string;
  adsenseEnabled: boolean;
  adsenseClientId: string;
};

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

function injectSiteConfigMeta(): Plugin {
  return {
    name: 'inject-site-config-meta',
    transformIndexHtml(html) {
      const origin = siteConfig.domain.replace(/\/+$/, '');
      const canonical = `${origin}/`;
      const ogImage = `${origin}/og-image.png`;
      const adsenseTag = siteConfig.adsenseEnabled
        ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${siteConfig.adsenseClientId}" crossorigin="anonymous"></script>`
        : `<!-- Google AdSense disabled in site.config.json (set adsenseEnabled: true after approval) -->`;

      return html
        .replaceAll('__SITE_CANONICAL__', canonical)
        .replaceAll('__SITE_OG_IMAGE__', ogImage)
        .replace('<!-- __ADSENSE_SCRIPT__ -->', adsenseTag);
    },
  };
}

export default defineConfig({
  plugins: [servePublicDirIndex(), injectSiteConfigMeta(), react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
});
