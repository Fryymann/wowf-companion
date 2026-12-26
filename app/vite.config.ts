import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  root: import.meta.dirname,
  // Set by the command, not by NODE_ENV, so a build can never point at the emulator.
  define: { __EMULATOR__: JSON.stringify(command === 'serve') },
  build: { outDir: '../dist', emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
}));
