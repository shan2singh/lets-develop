import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = 
{
  apiKey: "AIzaSyA_n2YuymowPCfubcnqlGXAiyFmtG8JGjA",
  authDomain: "lets-develop-1913f.firebaseapp.com",
  projectId: "lets-develop-1913f",
  storageBucket: "lets-develop-1913f.firebasestorage.app",
  messagingSenderId: "319376875235",
  appId: "1:319376875235:web:69dc8004d288e2156f6fd6",
  measurementId: "G-KP5Z2493CV"
};

const app = initializeApp(firebaseConfig);
getAnalytics(app);
export const db = getFirestore(app);