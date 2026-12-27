import { defineConfig, type Plugin } from 'vite';

/** Fetches the app and the Firebase settings with the page itself. Otherwise each is only asked for once the one before it has arrived. */
const loadEarly: Plugin = {
  name: 'load-early',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html, { bundle }) => {
    const main = Object.values(bundle!).find(f => f.type === 'chunk' && f.facadeModuleId?.endsWith('/src/main.ts'));
    if (main?.type !== 'chunk') throw new Error('The build has no chunk for main.ts to load early.');
    return [
      { tag: 'link', attrs: { rel: 'preload', href: '/__/firebase/init.json', as: 'fetch', crossorigin: true }, injectTo: 'head' },
      ...[main.fileName, ...main.imports].filter(f => !html.includes(f)).map(f => ({ tag: 'link', attrs: { rel: 'modulepreload', href: `/${f}`, crossorigin: true }, injectTo: 'head' as const })),
    ];
  } },
};

export default defineConfig(({ command }) => ({
  root: import.meta.dirname,
  // Set by the command, not by NODE_ENV, so a build can never point at the emulator.
  define: { __EMULATOR__: JSON.stringify(command === 'serve') },
  plugins: [loadEarly],
  // Firestore brings a whole regular expression engine for a kind of query this app never makes. See no-regex.ts.
  resolve: { alias: { re2js: `${import.meta.dirname}/src/no-regex.ts` } },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 600,
    // Firebase rarely changes, so browsers keep their copy of it when a new version of the app goes online.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'firebase', test: /node_modules/ }] } } } },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
}));
