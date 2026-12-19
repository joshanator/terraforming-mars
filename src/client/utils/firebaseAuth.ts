import {initializeApp, FirebaseApp} from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../../firebase-applet-config.json';

export interface FirebaseAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface SignInResult {
  user?: FirebaseAuthUser;
  errorCode?: string;
  needsExternalBrowser?: boolean;
  errorMessage?: string;
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

let firebaseApp: FirebaseApp | undefined;
let firebaseAuth: Auth | undefined;
let authReadyPromise: Promise<User | null> | undefined;

function hasValidFirebaseConfig(): boolean {
  return Boolean(
    firebaseConfig &&
    typeof firebaseConfig.apiKey === 'string' &&
    firebaseConfig.apiKey.length > 0 &&
    typeof firebaseConfig.projectId === 'string' &&
    firebaseConfig.projectId.length > 0,
  );
}

export function isFirebaseConfigured(): boolean {
  return hasValidFirebaseConfig();
}

function getFirebaseAuth(): Auth | undefined {
  if (!hasValidFirebaseConfig()) {
    return undefined;
  }
  if (!firebaseAuth) {
    firebaseApp = initializeApp(firebaseConfig);
    firebaseAuth = getAuth(firebaseApp);
  }
  return firebaseAuth;
}

function toAuthUser(user: User | null): FirebaseAuthUser | null {
  if (!user) {
    return null;
  }
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

export function isEmbeddedWebview(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getStandaloneSignInUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function waitForAuthReady(): Promise<FirebaseAuthUser | null> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return Promise.resolve(null);
  }
  if (!authReadyPromise) {
    authReadyPromise = new Promise<User | null>((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        unsubscribe();
        resolve(user);
      });
    });
  }
  return authReadyPromise.then(toAuthUser);
}

export function subscribeAuthState(callback: (user: FirebaseAuthUser | null) => void): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    callback(toAuthUser(user));
  });
}

export async function signInWithGoogle(): Promise<SignInResult> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return {errorMessage: 'Cloud sign-in is not configured.'};
  }

  // Firebase Auth pre-authorizes localhost, not 127.0.0.1.
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return {};
  }

  try {
    const credential = await signInWithPopup(auth, new GoogleAuthProvider());
    return {user: toAuthUser(credential.user) ?? undefined};
  } catch (err) {
    const code = typeof (err as {code?: unknown})?.code === 'string' ?
      (err as {code: string}).code :
      undefined;
    const message = err instanceof Error ? err.message : String(err);
    const needsExternalBrowser = isEmbeddedWebview() || (code !== undefined && POPUP_FALLBACK_CODES.has(code));
    return {
      errorCode: code,
      needsExternalBrowser,
      errorMessage: message,
    };
  }
}

export async function signOutGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return;
  }
  await signOut(auth);
}

export async function getAuthIdToken(): Promise<string | undefined> {
  const auth = getFirebaseAuth();
  if (!auth) {
    return undefined;
  }
  await waitForAuthReady();
  const user = auth.currentUser;
  if (!user) {
    return undefined;
  }
  try {
    return await user.getIdToken();
  } catch (err) {
    console.warn('Failed to get Firebase ID token:', err);
    return undefined;
  }
}

/**
 * Wrapper around fetch() that attaches the signed-in user's Firebase Bearer token
 * on roguelike API requests so profiles stay synced and protected across devices.
 */
export async function roguelikeFetch(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  const token = await getAuthIdToken();
  const headers = new Headers(init?.headers ?? undefined);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, {
    ...init,
    headers,
  });
}
