import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';

let adminApp: App | undefined;
let firestore: Firestore | undefined;
let firebaseAuth: Auth | undefined;

const getAdminApp = (): App => {
  if (adminApp) return adminApp;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Firebase Admin credentials are missing. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.',
    );
  }

  adminApp =
    getApps()[0] ??
    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });

  return adminApp;
};

const getAdminFirestore = (): Firestore => {
  firestore ??= getFirestore(getAdminApp());
  return firestore;
};

const getAdminAuth = (): Auth => {
  firebaseAuth ??= getAuth(getAdminApp());
  return firebaseAuth;
};

// Keep the existing db/auth API while deferring credential access until runtime use.
export const db = new Proxy({} as Firestore, {
  get(_target, property) {
    const value = Reflect.get(
      getAdminFirestore(),
      property,
      getAdminFirestore(),
    );
    return typeof value === 'function'
      ? value.bind(getAdminFirestore())
      : value;
  },
});

export const auth = new Proxy({} as Auth, {
  get(_target, property) {
    const value = Reflect.get(getAdminAuth(), property, getAdminAuth());
    return typeof value === 'function' ? value.bind(getAdminAuth()) : value;
  },
});
