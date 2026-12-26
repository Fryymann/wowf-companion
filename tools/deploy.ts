/**
 * Puts the access rules or the app online. Ian approves each release first.
 *   npm run deploy -- rules
 *   npm run deploy -- app
 * It always names the project, and takes nothing else, so it cannot reach another one.
 */
import { execFileSync } from 'node:child_process';

const PROJECT = 'doodcloud';
const TARGETS: Record<string, string> = { rules: 'firestore:rules', app: 'hosting:wowf-companion' };

const [target = '', ...extra] = process.argv.slice(2);
const only = Object.hasOwn(TARGETS, target) ? TARGETS[target] : undefined;
if (!only || extra.length) {
  console.error('Usage: npm run deploy -- rules|app');
  process.exit(2);
}
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const run = (command: string, ...args: string[]) => execFileSync(command, args, { stdio: 'inherit' });
try {
  if (git('status', '--porcelain')) throw new Error('Commit your changes first, so what goes online is in git.');
  if (target === 'app') run('npm', 'run', 'build');
  run('npx', '--no-install', 'firebase', 'deploy', '--config', 'firebase.live.json', '--project', PROJECT, '--only', only,
    '--message', git('rev-parse', '--short', 'HEAD'), '--non-interactive');
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
