import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
    getAuth
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCOl_MPiK5MfCHIMffovnxQAGTI5SyrKus",
    authDomain: "sunlaya-f9bcd.firebaseapp.com",
    projectId: "sunlaya-f9bcd",
    storageBucket: "sunlaya-f9bcd.firebasestorage.app",
    messagingSenderId: "349060099217",
    appId: "1:349060099217:web:3f609e4afdeba0b35b6330"
}

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

console.log("Firebase authenticated user:", auth.currentUser);

export { app };