import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Public Firebase web config (ships in the client by design). Project ksi-app-6ed14.
const firebaseConfig = {
  apiKey: "AIzaSyA5sIjdgEXdIVANFC9IjMzn15Cm7x9_LUw",
  authDomain: "ksi-app-6ed14.firebaseapp.com",
  projectId: "ksi-app-6ed14",
  storageBucket: "ksi-app-6ed14.firebasestorage.app",
  messagingSenderId: "153928695413",
  appId: "1:153928695413:web:2d355eb14a07ec710a023c",
};

export const firebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
