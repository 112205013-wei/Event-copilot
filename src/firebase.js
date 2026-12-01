import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAjh7rmsl-AGNz15aWASkheyjLzl4eGd-s",
  authDomain: "event-copilot-c6765.firebaseapp.com",
  projectId: "event-copilot-c6765",
  storageBucket: "event-copilot-c6765.firebasestorage.app",
  messagingSenderId: "683668815245",
  appId: "1:683668815245:web:e319f450bdfddbe08ed1c4",
  measurementId: "G-HQB6FKC92V"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true
});
