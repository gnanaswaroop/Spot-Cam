import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { buildRobots, buildSitemap } from './utils/sitemap';
import { renderPage, seoPages } from './utils/seo';
import { cacheVersion, listPrecacheUrls, renderServiceWorker } from './utils/precache';

/**
 * GitHub Pages can't rewrite /cam to the SPA, so emit a real index.html for each route (with its own
 * title, description, canonical and static content, see utils/seo.ts), plus a 404.html (unknown paths
 * fall back to the landing page).
 */
const spaRoutes = (): Plugin => ({
  name: 'spa-routes',
  apply: 'build',
  closeBundle() {
    const dist = path.resolve(__dirname, 'dist');
    const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    const origin = process.env.SITE_URL;
    const base = process.env.BASE_PATH ?? '/';
    const pages = seoPages(base);
    for (const page of pages) {
      const html = renderPage(template, page, origin);
      if (page.dir === '') {
        fs.writeFileSync(path.join(dist, 'index.html'), html);
      } else {
        fs.mkdirSync(path.join(dist, page.dir), { recursive: true });
        fs.writeFileSync(path.join(dist, page.dir, 'index.html'), html);
      }
    }
    // Unknown addresses show the landing page, but must not be indexed as copies of it.
    fs.writeFileSync(path.join(dist, '404.html'), renderPage(template, { ...pages[0], index: false }, origin));
  },
});

/**
 * Writes sitemap.xml and robots.txt. They need the site's address, which comes from the SITE_URL build
 * variable (the repository itself names no domain): without it only a plain robots.txt is written.
 */
const seoFiles = (): Plugin => ({
  name: 'seo-files',
  apply: 'build',
  closeBundle() {
    const dist = path.resolve(__dirname, 'dist');
    const origin = process.env.SITE_URL;
    if (origin) fs.writeFileSync(path.join(dist, 'sitemap.xml'), buildSitemap(origin));
    fs.writeFileSync(path.join(dist, 'robots.txt'), buildRobots(origin));
  },
});

/** All files under `dir`, as paths relative to it with forward slashes. */
const walk = (dir: string, prefix = ''): string[] =>
  fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap(entry => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? walk(dir, relative) : [relative];
  });

/**
 * Writes dist/sw.js: the service worker template with the list of built files to precache and a
 * version that changes whenever any of them does. Runs last, so every other plugin's files exist.
 */
const serviceWorker = (): Plugin => {
  let base = '/';
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      base = config.base;
    },
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist');
      const urls = listPrecacheUrls(walk(dist), base);
      const entries = urls.map(url => {
        const relative = url.slice(base.length); // '' for the home page, 'cam/' for a page, 'assets/x.js' for a file
        const target = relative === '' || relative.endsWith('/') ? `${relative}index.html` : relative;
        return { url, content: fs.readFileSync(path.join(dist, target)) };
      });
      const template = fs.readFileSync(path.resolve(__dirname, 'sw/sw.template.js'), 'utf8');
      fs.writeFileSync(
        path.join(dist, 'sw.js'),
        renderServiceWorker(template, { version: cacheVersion(entries), urls, base }),
      );
    },
  };
};

export default defineConfig({
  // Served from the root of the custom domain (https://spotcam.in/).
  // For a plain GitHub project site (https://<user>.github.io/Spot-Cam/) build with BASE_PATH=/Spot-Cam/.
  base: process.env.BASE_PATH ?? '/',
  // The version (package.json) and the moment of this build, shown on the Settings page.
  define: {
    __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  // basicSsl: self-signed HTTPS for the dev server so phones can use camera/geolocation.
  plugins: [react(), tailwindcss(), basicSsl(), spaRoutes(), seoFiles(), serviceWorker()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
