import {
    getSessionToken,
    validateSession,
    clearSession,
    isSessionInvalidError,
    loginWithGoogle
} from "../../shared/js/auth.js";

const GOOGLE_CLIENT_ID = "382055113607-tsn501fgtlisnflhf7ldeg87mh8f32n5.apps.googleusercontent.com";

const googleButton = document.getElementById("google-signin-button");
const loginMessage = document.getElementById("login-message");

function showLoginMessage(message) {
    loginMessage.textContent = message;
}

async function checkLoginSession() {
    const token = getSessionToken();

    if (!token) {
        return;
    }

    showLoginMessage("Checking your existing session...");

    try {
        await validateSession(token);

        window.location.replace(
            "../dashboard/dashboard.html"
        );

    } catch (error) {
        console.error("Existing session check failed:", error);

        if (isSessionInvalidError(error)) {
            clearSession();
            showLoginMessage("");
            return;
        }

        // Keep the token. The backend may simply be unavailable.
        showLoginMessage(
            "Unable to verify your existing session. You can try signing in again."
        );
    }
}

async function handleGoogleCredential(response) {
    if (!response || !response.credential) {
        showLoginMessage("Google sign-in failed. Please try again.");
        return;
    }

    showLoginMessage("Verifying your account...");

    try {
        await loginWithGoogle(response.credential);

        window.location.replace(
            "../dashboard/dashboard.html"
        );

    } catch (error) {
        console.error("Login error:", error);

        showLoginMessage(
            error.message || "Unable to sign in. Please try again."
        );
    }
}

function initializeGoogleSignIn() {
    if (!window.google || !window.google.accounts) {
        showLoginMessage(
            "Unable to load Google Sign-In. Please refresh."
        );
        return;
    }

    google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
        auto_select: false
    });

    google.accounts.id.renderButton(
        googleButton,
        {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "rectangular",
            logo_alignment: "left",
            width: Math.min(320, googleButton.clientWidth)
        }
    );
}

document.addEventListener("DOMContentLoaded", async () => {
    await checkLoginSession();
    initializeGoogleSignIn();
});