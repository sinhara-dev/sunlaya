import {
    getSessionToken,
    validateSession,
    clearSession,
    loginWithGoogle
} from "../../shared/js/auth.js";

const GOOGLE_CLIENT_ID = "382055113607-tsn501fgtlisnflhf7ldeg87mh8f32n5.apps.googleusercontent.com";

const googleButton = document.getElementById("google-signin-button");
const loginMessage = document.getElementById("login-message");

async function checkExistingSession() {

    // Allow intentional visits to the public website.
    const params = new URLSearchParams(window.location.search);
    console.log("URL parameters:", params.toString());

    if (params.get("view") === "public") {
        initializeGoogleSignIn();
        return;
    }

    const token = getSessionToken();

    if (!token) {
        initializeGoogleSignIn();
        return;
    }

    try {
        const result = await validateSession(token);

        if (result.valid) {
            window.location.replace(
                "../dashboard/dashboard.html"
            );
            return;
        }

        clearSession();

    } catch (error) {
        console.error("Session validation failed:", error);

        showLoginMessage(
            "Unable to verify your session. Please check your internet connection and try again."
        );
    }

    initializeGoogleSignIn();
}

function showLoginMessage(message) {
    loginMessage.textContent = message;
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

    if (!window.google || !google.accounts) {
        showLoginMessage("Unable to load Google Sign-In. Please refresh.");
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

checkExistingSession();
