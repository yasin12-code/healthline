import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// These values come from your .env.local file
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase conditionally (prevents crashing if .env.local is missing)
const hasKeys = !!firebaseConfig.apiKey;

export const app = hasKeys ? initializeApp(firebaseConfig) : null;
export const auth = hasKeys ? getAuth(app) : null;
export const db = hasKeys ? getFirestore(app) : null;

export const googleProvider = hasKeys ? new GoogleAuthProvider() : null;
if (hasKeys) {
  googleProvider.addScope('https://www.googleapis.com/auth/calendar.events');
  googleProvider.addScope('https://www.googleapis.com/auth/gmail.readonly');
}

// Export helper functions
export const logInWithGoogle = async () => {
  if (!hasKeys) {
    alert("Firebase is not configured! Please add your keys to .env.local and restart the server.");
    return null;
  }
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential.accessToken;
  if (token) localStorage.setItem('google_access_token', token);
  return result;
};

export const logOut = async () => {
  if (!hasKeys) return;
  localStorage.removeItem('google_access_token');
  await signOut(auth);
};

export const safeOnAuthStateChanged = (callback) => {
  if (!hasKeys) return () => {}; // return empty unsubscribe
  return onAuthStateChanged(auth, callback);
};
