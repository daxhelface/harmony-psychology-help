import { initializeApp } from "firebase/app";
import {
    browserLocalPersistence,
    getAuth,
    setPersistence,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";

const firebaseConfig = {
  apiKey: "AIzaSyCcjxzM4cRQzSSzt2BAWgS06RN8Ek2noH4",
  authDomain: "harmony-cycology-help.firebaseapp.com",
  projectId: "harmony-cycology-help",
  storageBucket: "harmony-cycology-help.appspot.com",
  messagingSenderId: "830514119152",
  appId: "1:830514119152:android:bf5909a2a22fcca4e05d35",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

if (Platform.OS === "web") {
  void setPersistence(auth, browserLocalPersistence).catch((error) => {
    console.warn("Firebase persistence setup failed", error);
  });
}

export const db = getFirestore(app);
