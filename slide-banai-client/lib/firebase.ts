import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

/**
 * Firebase web config.
 *
 * Values come from VITE_FIREBASE_* environment variables. If they are not
 * set, the public config of the existing `slidebanai-d4210` project is used
 * (the same one the live site uses). Firebase web API keys are not secrets:
 * they only identify the project, access is controlled by Firebase rules and
 * "Authorized domains".
 */
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || "slidebanai-d4210";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBBqNA6aQxVL3zzFFBlq5FepgAs_lFKHiE",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
  projectId,
  storageBucket: `${projectId}.appspot.com`,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "909876543210",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "a9-auth",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export { app, auth };
