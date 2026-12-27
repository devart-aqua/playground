import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'url';
import path from 'path';

import { preloadDynamicChunks } from './vite/preload-chunks';
import { prerenderPlugin } from './vite/prerender';
import { inlineCss } from './vite/inline-css';
import { compileGrammarPlugin } from './vite/compile-grammar';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function offlineCachePlugin(): Plugin {
  return {
    name: 'offline-cache',
    apply: 'build',
    generateBundle(_options, bundle) {
      const bundledFiles = Object.keys(bundle).filter((fileName) =>
        fileName !== 'service-worker.js' && !fileName.endsWith('.map')
      );
      const publicFiles = [
        'index.html',
        'manifest.webmanifest',
        'favicon.svg',
        'icon.svg',
        'wasm/luau.wasm',
        'font/BuilderSans-Regular.woff2',
        'font/BuilderMono-Regular.woff2',
      ];
      const precacheFiles = [...new Set([...bundledFiles, ...publicFiles])]
        .map((fileName) => `./${fileName}`);
      const cacheVersion = createHash('sha256').update(precacheFiles.join('\n')).digest('hex').slice(0, 12);

      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: `
const CACHE_NAME = 'luau-playground-offline-${cacheVersion}';
const PRECACHE_FILES = ${JSON.stringify(precacheFiles)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_FILES.map((file) => new URL(file, self.registration.scope).href)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('luau-playground-offline-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch((error) => {
        if (request.mode === 'navigate') {
          return caches.match(new URL('./index.html', self.registration.scope), { ignoreVary: true }).then((fallback) => {
            if (fallback) return fallback;
            throw error;
          });
        }
        throw error;
      });
    })
  );
});
`,
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
    plugins: [
      compileGrammarPlugin(),
      svelte(),
      tailwindcss(),
      preloadDynamicChunks(),
      prerenderPlugin(),
      inlineCss(mode === 'android'),
      offlineCachePlugin(),
    ],
    resolve: {
      alias: {
        '$lib': path.resolve(__dirname, './src/lib'),
      },
    },
    build: {
      target: 'chrome68',
      cssTarget: 'chrome68',
      sourcemap: mode !== 'android',
    },
  }));
