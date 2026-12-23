import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

// Release 1 talks only to the local emulator. The demo- prefix means Firebase never contacts a real project.
const app = initializeApp({ projectId: 'demo-wowf', apiKey: 'emulator', authDomain: 'localhost' });
export const auth = getAuth(app);
export const db = getFirestore(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8180);
