import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
