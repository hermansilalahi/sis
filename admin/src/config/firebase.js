import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyCjuZ3x_jYj7EFJg0yu0yCM6cF7R0Lu-ek",
  authDomain: "sis-firebase-f97bd.firebaseapp.com",
  projectId: "sis-firebase-f97bd",
  storageBucket: "sis-firebase-f97bd.firebasestorage.app",
  messagingSenderId: "1006337220519",
  appId: "1:1006337220519:web:2f9103652870d34c1c6082"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
