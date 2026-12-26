import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (!norm.includes('/node_modules/')) return undefined;
          if (
            norm.includes('/node_modules/firebase/') ||
            norm.includes('/node_modules/@firebase/')
          ) {
            return 'firebase';
          }
          if (norm.includes('/node_modules/jspdf/')) {
            return 'jspdf';
          }
          if (norm.includes('/node_modules/lucide-react/')) {
            return 'lucide-react';
          }
          return undefined;
        },
      },
    },
  },
});

