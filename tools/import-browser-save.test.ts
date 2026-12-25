import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const run = (file: string) => spawnSync('node', ['tools/import-browser-save.ts', 'steezi', file], { encoding: 'utf8' });

it('says there is nothing to import when a save only has ticked materials', () => {
  const folder = mkdtempSync(join(tmpdir(), 'import-save-'));
  try {
    const file = join(folder, 'save.json');
    writeFileSync(file, JSON.stringify({ version: 2, checkedEdits: { 0: true } }));
    const { status, stdout, stderr } = run(file);
    expect(stderr).toContain('Not imported: Ticked crafting materials');
    expect(stderr).toContain('No importable changes');
    expect(stderr).not.toContain('1 to 1000 facts');
    expect(stdout).toBe('');
    expect(status).toBe(0);
  } finally { rmSync(folder, { recursive: true }); }
});

it('still prints a patch for a save with progress', () => {
  const { status, stdout } = run('fixtures/old-browser-save.json');
  expect(status).toBe(0);
  expect((JSON.parse(stdout) as { changes: unknown[] }).changes.length).toBeGreaterThan(0);
});
