import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyCJN6zuRZ1_m1TLxfoHoOr7Bk1DJgow6co",
  authDomain: "chat-2a9ab.firebaseapp.com",
  databaseURL: "https://chat-2a9ab-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "chat-2a9ab",
  storageBucket: "chat-2a9ab.firebasestorage.app",
  messagingSenderId: "396770865289",
  appId: "1:770865289:web:f2b8e597cbe89970381658"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);

export { app };
