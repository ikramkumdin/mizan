// Firebase is used when the VITE_FIREBASE_* settings exist (set them in Vercel). Without them MIZAN runs in demo mode on this device.
import { initializeApp, type FirebaseApp } from "firebase/app";
import { browserPopupRedirectResolver, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";

const env = import.meta.env;
function onSite() {
  if (typeof location === "undefined" || env.VITE_FIREBASE_AUTH_ON_SITE === "0") return false;
  return location.protocol === "https:" && !/^(localhost|127\.|\[::1\])/.test(location.hostname);
}
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  // On the live site, sign-in runs through this site's own /__/auth (vercel.json forwards it to Firebase).
  // iPhone home-screen apps and Safari need this; on localhost we use Firebase's own domain.
  authDomain: (onSite() ? location.host : env.VITE_FIREBASE_AUTH_DOMAIN) as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const hasFirebase = !!(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp | undefined, auth: Auth | undefined, fs: Firestore | undefined;
if (hasFirebase) {
  app = initializeApp(config);
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  // offline cache: plans and money you add without internet sync when you're back online
  fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
}
export { app, auth, fs };
export const google = new GoogleAuthProvider();
