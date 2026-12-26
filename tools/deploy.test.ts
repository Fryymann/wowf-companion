import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { build } from 'vite';
import { expect, it } from 'vitest';

const deploy = (...args: string[]) => spawnSync('node', ['tools/deploy.ts', ...args], { encoding: 'utf8' });

it.each([[], ['everything'], ['toString'], ['app', '--project', 'another-project'], ['rules', 'app']])('refuses anything but one known target: %j', (...args) => {
  const r = deploy(...args.flat());
  expect(r.status).toBe(2);
  expect(r.stderr).toContain('Usage');
});

it('sends the app only to its own site', () => {
  const live = JSON.parse(readFileSync('firebase.live.json', 'utf8')) as { hosting: { site: string } };
  expect(live.hosting.site).toBe('wowf-companion');
});

it('never builds an app that uses the emulator, whatever NODE_ENV says', async () => {
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  try {
    const built = await build({ configFile: 'app/vite.config.ts', logLevel: 'silent', build: { write: false } });
    const code = [built].flat().flatMap(b => ('output' in b ? b.output : [])).map(o => (o.type === 'chunk' ? o.code : '')).join('\n');
    expect(code).toContain('/__/firebase/init.json');
    expect(code).not.toContain('127.0.0.1:9199');
    expect(code).not.toContain('demo-wowf');
  } finally { process.env.NODE_ENV = before; }
});
