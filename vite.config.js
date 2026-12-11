import { readdirSync, statSync, existsSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function collectHtmlEntries(baseDir, rootDir) {
  const entries = {};
  if (!existsSync(baseDir)) return entries;

  function walk(dir) {
    for (const item of readdirSync(dir)) {
      const full = resolve(dir, item);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (item.endsWith('.html')) {
        const rel = relative(rootDir, full).replace(/\\/g, '/').replace(/\.html$/, '');
        const key = rel.replace(/[^a-zA-Z0-9]+/g, '_');
        entries[key] = full;
      }
    }
  }

  walk(baseDir);
  return entries;
}

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      '@mui/material',
      '@emotion/react',
      '@emotion/styled',
      'three',
      'animejs',
      'lottie-web',
      'motion',
      'lucide-react',
      'jspdf',
      '@supabase/supabase-js'
    ]
  },
  server: {
    port: 8000,
    open: false
  },
  preview: {
    port: 8000
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        en: resolve(__dirname, 'en/index.html'),
        portal: resolve(__dirname, 'portal.html'),
        admin: resolve(__dirname, 'admin.html'),
        classroom: resolve(__dirname, 'classroom.html'),
        taller: resolve(__dirname, 'taller.html'),
        tienda: resolve(__dirname, 'tienda.html'),
        verificar: resolve(__dirname, 'verificar.html'),
        notfound: resolve(__dirname, '404.html'),
        ...collectHtmlEntries(resolve(__dirname, 'instagram'), __dirname),
        ...collectHtmlEntries(resolve(__dirname, 'lp'), __dirname),
        ...collectHtmlEntries(resolve(__dirname, 'talleres'), __dirname),
        ...collectHtmlEntries(resolve(__dirname, 'cursos'), __dirname)
      }
    }
  }
});
