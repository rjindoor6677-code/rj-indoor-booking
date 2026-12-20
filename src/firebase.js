import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

// Firebase web config supplied by the RJ INDOOR owner.
// Never add service-account credentials or private keys to this file.
const firebaseConfig = {
  apiKey: "AIzaSyDGHCfGZtpu3bMvTpLrNOfSGwBX8Jauzuw",
  authDomain: "rj-indoor.firebaseapp.com",
  projectId: "rj-indoor",
  storageBucket: "rj-indoor.firebasestorage.app",
  messagingSenderId: "461026653743",
  appId: "1:461026653743:web:e46c8a38dc1069a08878da",
  measurementId: "G-98JSSNK5VS"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, "asia-south1");