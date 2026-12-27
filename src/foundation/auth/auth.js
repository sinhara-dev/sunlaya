
import {
    browserLocalPersistence,
    setPersistence,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { auth, db } from "../firebase/firebase.js";

let initializationPromise = null;
let authStateUnsubscribe = null;
let currentUser = auth.currentUser;

export function initializeAuth() {
    if (!initializationPromise) {
        initializationPromise = initialize();
    }

    return initializationPromise;
}

async function initialize() {
    try {
        await setPersistence(auth, browserLocalPersistence);

        return await new Promise((resolve, reject) => {
            let initialStateResolved = false;

            authStateUnsubscribe = onAuthStateChanged(
                auth,
                user => {
                    currentUser = user;

                    if (!initialStateResolved) {
                        initialStateResolved = true;
                        resolve(user);
                    }
                },
                error => {
                    authStateUnsubscribe?.();
                    authStateUnsubscribe = null;
                    reject(error);
                }
            );
        });
    } catch (error) {
        initializationPromise = null;
        throw error;
    }
}

export function getCurrentUser() {
    return currentUser;
}

export async function signInWithGoogle() {
    const provider = new GoogleAuthProvider();

    provider.setCustomParameters({
        prompt: "select_account"
    });

    const result = await signInWithPopup(auth, provider);

    currentUser = result.user;

    return result.user;
}

export async function signOutUser() {
    await signOut(auth);
    currentUser = null;
}

export async function resolveUserAccess() {
    const user = getCurrentUser();

    if (!user) {
        return {
            authenticated: false,
            canAccessDashboard: false,
            status: "SIGNED_OUT",
            user: null
        };
    }

    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
        return {
            authenticated: true,
            canAccessDashboard: false,
            status: "NOT_REGISTERED",
            user: null
        };
    }

    const userData = snapshot.data();

    const isActive = userData.status === "ACTIVE";
    const hasValidRole = ["ADMIN", "STAFF"].includes(userData.role);

    return {
        authenticated: true,
        canAccessDashboard: isActive && hasValidRole,
        status: userData.status,
        user: {
            uid: user.uid,
            email: user.email,
            name: userData.name,
            role: userData.role,
            status: userData.status
        }
    }; 
}
