
const API_URL = "https://script.google.com/macros/s/AKfycbyMwfD2l4a9KFChLBLnYWBz13xqWgE4saYC0vn8yP_Th98kVrPEt426O9pMPZn2rMzZwQ/exec";

// Local storage keys
const AUTH_KEYS = {
    TOKEN: "sunlaya_session",
    USER: "sunlaya_user",
    EXPIRES_AT: "sunlaya_session_expires_at"
};

export async function loginWithGoogle(idToken) {
    const response = await apiRequest({
        action: "login",
        idToken: idToken
    });

    if (!response.success) {
        throw new Error(
            response.error?.message || "Login failed."
        );
    }

    saveSession(response.data);

    return response.data;
}

// Save the session returned by the backend
export function saveSession(data) {
    localStorage.setItem(AUTH_KEYS.TOKEN, data.token);
    localStorage.setItem(
        AUTH_KEYS.USER,
        JSON.stringify(data.user)
    );
    localStorage.setItem(AUTH_KEYS.EXPIRES_AT, data.expiresAt);
}


// Retrieve the stored token
export function getSessionToken() {
    return localStorage.getItem(AUTH_KEYS.TOKEN);
}


// Retrieve stored user details for UI display
export function getStoredUser() {
    try {
        const user = localStorage.getItem(AUTH_KEYS.USER);
        return user ? JSON.parse(user) : null;
    } catch {
        return null;
    }
}


// Clear all locally stored session information
export function clearSession() {
    Object.values(AUTH_KEYS).forEach(key => {
        localStorage.removeItem(key);
    });
}


// Common API request helper
export async function apiRequest(payload) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }

    return await response.json();
}


// Validate the session with Apps Script
export async function validateSession(token = getSessionToken()) {
    if (!token) {
        return { valid: false };
    }

    const response = await apiRequest({
        action: "validate",
        token: token
    });

    if (!response.success) {
        return { valid: false };
    }

    return {
        valid: true,
        user: response.data
    };
}


// Logout and revoke the server-side session
export async function logout() {
    const token = getSessionToken();

    try {
        if (token) {
            await apiRequest({
                action: "logout",
                token: token
            });
        }
    } finally {
        clearSession();
    }
}
