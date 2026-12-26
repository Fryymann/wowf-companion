import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

declare const __EMULATOR__: boolean;
/** `npm run local` and the tests use the emulator. Only a built copy uses the real project. See vite.config.ts. */
export const onEmulator = __EMULATOR__;

/** Firebase Hosting serves the settings of the project it runs in, so none are kept in this repo. */
async function hostedConfig(): Promise<FirebaseOptions> {
  const r = await fetch('/__/firebase/init.json');
  if (!r.ok) throw new Error(`the Firebase settings did not load (${r.status})`);
  return await r.json() as FirebaseOptions;
}

// The demo- prefix means Firebase never contacts a real project.
const app = initializeApp(onEmulator ? { projectId: 'demo-wowf', apiKey: 'emulator', authDomain: 'localhost' } : await hostedConfig());
export const auth = getAuth(app);
export const db = getFirestore(app);
if (onEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8180);
}
