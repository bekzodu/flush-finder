// Environment configuration
// In a production app, you'd want to use environment variables
// For Expo, you can use app.config.js or expo-constants

export const ENV = {
  // Firebase config - these are safe to expose in client-side code
  FIREBASE_API_KEY: "AIzaSyApPhokvOdQxQ9dOns89Qx6U_eZz_AgXJg",
  FIREBASE_AUTH_DOMAIN: "flush-finder4.firebaseapp.com",
  FIREBASE_PROJECT_ID: "flush-finder4",
  FIREBASE_STORAGE_BUCKET: "flush-finder4.firebasestorage.app",
  FIREBASE_MESSAGING_SENDER_ID: "500044191175",
  FIREBASE_APP_ID: "1:500044191175:web:e0f7335164cea165eeb5e2",
  FIREBASE_MEASUREMENT_ID: "G-05F6E8QV15",
  
  // Google Maps API Key - for Places autocomplete and geocoding
  GOOGLE_MAPS_API_KEY: "AIzaSyC1PARaywJ3BljmC2up3wW_AYng2_3zDmY",
  
  // App configuration
  APP_NAME: "RestStop",
  APP_VERSION: "1.0.0",
  
  // Development flags
  IS_DEV: __DEV__,
  ENABLE_LOGGING: __DEV__,
};

// Security note: Firebase client config is safe to expose
// The real security comes from Firestore security rules
// Never put server-side API keys or secrets here
