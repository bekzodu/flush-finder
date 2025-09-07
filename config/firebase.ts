// Import the functions you need from the SDKs you need
import { getAnalytics } from "firebase/analytics";
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { ENV } from "./env";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: ENV.FIREBASE_API_KEY,
  authDomain: ENV.FIREBASE_AUTH_DOMAIN,
  projectId: ENV.FIREBASE_PROJECT_ID,
  storageBucket: ENV.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: ENV.FIREBASE_MESSAGING_SENDER_ID,
  appId: ENV.FIREBASE_APP_ID,
  measurementId: ENV.FIREBASE_MEASUREMENT_ID
};

console.log('🔥 FIREBASE DEBUG: Initializing Firebase with config:', {
  apiKey: ENV.FIREBASE_API_KEY ? '[REDACTED]' : 'missing',
  authDomain: ENV.FIREBASE_AUTH_DOMAIN,
  projectId: ENV.FIREBASE_PROJECT_ID,
  storageBucket: ENV.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: ENV.FIREBASE_MESSAGING_SENDER_ID,
  appId: ENV.FIREBASE_APP_ID ? '[REDACTED]' : 'missing',
  measurementId: ENV.FIREBASE_MEASUREMENT_ID
});

// Initialize Firebase
const app = initializeApp(firebaseConfig);
console.log('🔥 FIREBASE DEBUG: Firebase app initialized');

// Initialize Firebase Auth - simple initialization, persistence is automatic in React Native
export const auth = getAuth(app);
export const db = getFirestore(app);

console.log('🔥 FIREBASE DEBUG: Auth and Firestore initialized');
console.log('🔥 FIREBASE DEBUG: Auth instance:', !!auth);
console.log('🔥 FIREBASE DEBUG: DB instance:', !!db);

// Analytics (optional - only works on web and with proper setup)
let analytics;
if (typeof window !== 'undefined' && ENV.FIREBASE_MEASUREMENT_ID) {
  try {
    analytics = getAnalytics(app);
    console.log('🔥 FIREBASE DEBUG: Analytics initialized');
  } catch (error) {
    if (ENV.ENABLE_LOGGING) {
      console.log('🔥 FIREBASE DEBUG: Analytics not available:', error);
    }
  }
}

export { analytics };
export default app;
