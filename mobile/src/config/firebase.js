import { initializeApp } from "firebase/app";
import { initializeAuth, getReactNativePersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});
export const db = getFirestore(app);
