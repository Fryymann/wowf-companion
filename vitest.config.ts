import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['shared/test/**/*.test.ts', 'tools/**/*.test.ts', 'app/src/**/*.test.ts'] } },
      // These need the local emulator, so they run through `npm run test:rules`.
      { test: { name: 'emulator', include: ['firebase/test/**/*.test.ts'], fileParallelism: false } },
    ],
  },
});
