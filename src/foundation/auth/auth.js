import {
    browserLocalPersistence,
    setPersistence,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "../firebase/firebase.js";

import { auth } from "../firebase/firebase.js";

let initializationPromise = null;

let currentUser = null;

function waitForInitialAuthState() {
    return new Promise((resolve, reject) => {
        const unsubscribe = onAuthStateChanged(
            auth,
            user => {
                unsubscribe();
                currentUser = user;
                resolve(user);
            },
            error => {
                unsubscribe();
                reject(error);
            }
        );
    });
}

export function initializeAuth() {
    if (!initializationPromise) {
        initializationPromise = initialize();
    }

    return initializationPromise;
}

async function initialize() {
    try {
        await setPersistence(auth, browserLocalPersistence);

        return await waitForInitialAuthState();

    } catch (error) {
        initializationPromise = null;
        throw error;
    }
}

export function getCurrentUser() {
    return currentUser;
}

export async function resolveUserAccess() {
    const user = getCurrentUser();

    if (!user) {
        return {
            authenticated: false,
            canAccessDashboard: false,
            user: null
        };
    }

    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
        return {
            authenticated: true,
            canAccessDashboard: false,
            user: null
        };
    }

    const userData = snapshot.data();

    const isActive = userData.status === "ACTIVE";

    const hasValidRole = ["ADMIN", "STAFF"].includes(userData.role);

    return {
        authenticated: true,
        canAccessDashboard: isActive && hasValidRole,
        user: {
            uid: user.uid,
            email: user.email,
            name: userData.name,
            role: userData.role,
            status: userData.status
        }
    };
}
