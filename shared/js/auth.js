import {
    cachedApiRequest,
    invalidateApiCache
} from "./api-cache.js";

const API_URL = "https://script.google.com/macros/s/AKfycbyMwfD2l4a9KFChLBLnYWBz13xqWgE4saYC0vn8yP_Th98kVrPEt426O9pMPZn2rMzZwQ/exec";

// Local storage keys
const AUTH_KEYS = {
    TOKEN: "sunlaya_session",
    USER: "sunlaya_user",
    EXPIRES_AT: "sunlaya_session_expires_at"
};

// Backend authentication error codes
export const AUTH_ERROR_CODES = {
    INVALID_SESSION: "INVALID_SESSION",
    USER_NOT_FOUND: "USER_NOT_FOUND",
    USER_NOT_REGISTERED: "USER_NOT_REGISTERED",
    USER_INACTIVE: "USER_INACTIVE",
    USER_PENDING: "USER_PENDING",
    INVALID_ROLE: "INVALID_ROLE",
    USER_REJECTED: "USER_REJECTED"
};

// Custom API error
export class ApiError extends Error {
    constructor(message, code = "INTERNAL_ERROR") {
        super(message);
        this.name = "ApiError";
        this.code = code;
    }
}

// Check whether an error means the stored session is no longer valid.
export function isSessionInvalidError(error) {
    return [
        AUTH_ERROR_CODES.INVALID_SESSION,
        AUTH_ERROR_CODES.USER_NOT_FOUND,
        AUTH_ERROR_CODES.USER_INACTIVE,
        AUTH_ERROR_CODES.USER_PENDING,
        AUTH_ERROR_CODES.INVALID_ROLE
    ].includes(error?.code);
}

// Save the session returned by the backend.
export function saveSession(data) {
    if (!data?.token || !data?.user) {
        throw new Error("Invalid session data received from the server.");
    }

    localStorage.setItem(AUTH_KEYS.TOKEN, data.token);
    localStorage.setItem(
        AUTH_KEYS.USER,
        JSON.stringify(data.user)
    );
    localStorage.setItem(
        AUTH_KEYS.EXPIRES_AT,
        data.expiresAt || ""
    );
}

// Retrieve the stored token.
export function getSessionToken() {
    return localStorage.getItem(AUTH_KEYS.TOKEN);
}

// Retrieve stored user details for UI display.
export function getStoredUser() {
    try {
        const user = localStorage.getItem(AUTH_KEYS.USER);
        return user ? JSON.parse(user) : null;
    } catch {
        return null;
    }
}

// Clear all locally stored session information.
export function clearSession() {
    Object.values(AUTH_KEYS).forEach(key => {
        localStorage.removeItem(key);
    });
}

// Common API request helper.
// Preserve the existing { success, data, error } response contract.
export async function apiRequest(payload, options = {}) {
    const action = payload?.action;
    const requestBody = JSON.stringify(payload);

    async function performRequest() {
        console.log(`POST ${action}`);

    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
            body: requestBody,
        signal: options.signal
    });

    if (!response.ok) {
        throw new ApiError(
            `API request failed: ${response.status}`,
            "HTTP_ERROR"
        );
    }

    return await response.json();
}

    // Cache read-only GET APIs.
    // Requests with AbortSignal bypass caching so that
    // cancellation by one caller cannot affect another caller.
    if (
        typeof action === "string" &&
        action.startsWith("get") &&
        !options.signal
    ) {
        return cachedApiRequest(
            requestBody,
            performRequest
        );
    }

    // Execute non-cacheable requests normally.
    const response = await performRequest();

    // Any successful non-GET request invalidates existing data.
    if (
        typeof action === "string" &&
        !action.startsWith("get") &&
        response?.success === true
    ) {
        invalidateApiCache();
    }

    return response;
}


// Convert a backend response into either data or a structured error.
function unwrapResponse(response) {
    if (!response.success) {
        throw new ApiError(
            response.error?.message || "The request could not be completed.",
            response.error?.code || "INTERNAL_ERROR"
        );
    }

    return response.data;
}

// Validate the session with Apps Script.
export async function validateSession(
    token = getSessionToken(),
    options = {}
) {
    if (!token) {
        throw new ApiError(
            "Session token is missing.",
            AUTH_ERROR_CODES.INVALID_SESSION
        );
    }

    const response = await apiRequest(
        {
            action: "validate",
            token: token
        },
        options
    );

    return {
        valid: true,
        user: unwrapResponse(response)
    };
}

// Authenticate using Google Sign-In.
export async function loginWithGoogle(idToken) {
    const response = await apiRequest({
        action: "login",
        idToken: idToken
    });

    const data = unwrapResponse(response);

    saveSession(data);

    return data;
}

// Submit a request for staff access using Google authentication.
export async function requestStaffAccess(idToken) {
    if (!idToken) {
        throw new ApiError(
            "Google authentication is required.",
            "INVALID_GOOGLE_TOKEN"
        );
    }

    const response = await apiRequest({
        action: "requestStaffAccess",
        idToken: idToken
    });

    return unwrapResponse(response);
}

// Logout and revoke the server-side session.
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