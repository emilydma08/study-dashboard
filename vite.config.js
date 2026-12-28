import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative paths, so the build also works from a GitHub Pages subfolder.
  base: './',
  plugins: [react(), tailwindcss()],
  // Firebase is big, but it loads after the page is already showing.
  build: { chunkSizeWarningLimit: 700 },
  // Saved data belongs to one address, including the port. So if 5173 is taken,
  // stop with an error instead of opening an empty dashboard on another port.
  server: { port: 5173, strictPort: true },
  test: { include: ['tests/**/*.test.js'] },
});
