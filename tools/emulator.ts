import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

/** Admin access skips the access rules, so these tools refuse to run against anything but the local emulator. */
export function emulatorAdmin() {
  const local = /^(127\.0\.0\.1|localhost):\d+$/;
  if (!local.test(process.env.FIRESTORE_EMULATOR_HOST ?? '') || !local.test(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '')) {
    throw new Error('This only runs inside the local emulator. Use: npm run emulate -- "<command>"');
  }
  const app = initializeApp({ projectId: 'demo-wowf' }, `tools-${Math.random()}`);
  return { db: getFirestore(app), auth: getAuth(app) };
}
