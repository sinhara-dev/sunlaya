
import {
    getSessionToken,
    validateSession,
    clearSession,
    isSessionInvalidError,
    loginWithGoogle,
    requestStaffAccess,
    AUTH_ERROR_CODES
} from "../../shared/js/auth.js";

const GOOGLE_CLIENT_ID = "382055113607-tsn501fgtlisnflhf7ldeg87mh8f32n5.apps.googleusercontent.com";

const googleButton = document.getElementById("google-signin-button");
const googleContainer = document.getElementById("google-signin-container");
const accessRequestContainer = document.getElementById("access-request-container");
const accessRequestSuccess = document.getElementById("access-request-success");
const requestAccessButton = document.getElementById("request-access-button");
const loginMessage = document.getElementById("login-message");

let googleIdToken = null;

function showLoginMessage(message) {
    loginMessage.textContent = message;
}

function showAccessRequest() {
    googleContainer.hidden = true;
    accessRequestContainer.hidden = false;
    accessRequestSuccess.hidden = true;

    const heading = accessRequestContainer.querySelector(
        ".access-warning h2"
    );

    const message = accessRequestContainer.querySelector(
        ".access-warning p"
    );

    heading.textContent = "Access Required";

    message.textContent =
        "This Google account does not currently have permission to access the Sunlaya management system.";

    requestAccessButton.dataset.idleLabel = "Request Access";
    requestAccessButton.textContent = "Request Access";

    showLoginMessage("");
}

function showRejectedAccessRequest() {
    showAccessRequest();

    const heading = accessRequestContainer.querySelector(
        ".access-warning h2"
    );

    const message = accessRequestContainer.querySelector(
        ".access-warning p"
    );

    heading.textContent = "Request Rejected";

    message.textContent =
        "Your previous staff access request was rejected by the administrator. You may submit a new request for review.";

    requestAccessButton.dataset.idleLabel = "Request Access Again";
    requestAccessButton.textContent = "Request Access Again";
}

function showSignIn() {
    googleContainer.hidden = false;
    accessRequestContainer.hidden = true;
    accessRequestSuccess.hidden = true;
}

function showRequestSuccess() {
    googleContainer.hidden = true;
    accessRequestContainer.hidden = true;
    accessRequestSuccess.hidden = false;
    showLoginMessage("");
}

async function checkLoginSession() {
    const token = getSessionToken();

    if (!token) return;

    showLoginMessage("Checking your existing session...");

    try {
        await validateSession(token);
        window.location.replace("../dashboard/dashboard.html");
    } catch (error) {
        console.error("Existing session check failed:", error);

        if (isSessionInvalidError(error)) {
            clearSession();
            showLoginMessage("");
            return;
        }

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

    googleIdToken = response.credential;

    showSignIn();
    showLoginMessage("Verifying your account...");

    try {
        await loginWithGoogle(googleIdToken);

        window.location.replace("../dashboard/dashboard.html");

    } catch (error) {
        console.error("Login error:", error);

        if (error.code === AUTH_ERROR_CODES.USER_NOT_REGISTERED) {
            showAccessRequest();
            return;
        }

        if (error.code === AUTH_ERROR_CODES.USER_PENDING) {
            showLoginMessage(
                "Your access request is awaiting administrator approval."
            );
            return;
        }

        if (error.code === AUTH_ERROR_CODES.USER_REJECTED) {
            showRejectedAccessRequest();
            return;
        }

        if (error.code === AUTH_ERROR_CODES.USER_INACTIVE) {
            showLoginMessage(
                "Your Sunlaya account is inactive. Please contact the administrator."
            );
            return;
        }

        showLoginMessage(
            error.message || "Unable to sign in. Please try again."
        );
    }
}

async function handleRequestAccess() {
    if (!googleIdToken) {
        showLoginMessage("Please sign in with Google again.");
        showSignIn();
        return;
    }

    requestAccessButton.disabled = true;
    requestAccessButton.textContent = "Submitting...";
    showLoginMessage("");

    try {
        const result = await requestStaffAccess(googleIdToken);

        if (
            result.status === "REQUEST_SUBMITTED" ||
            result.status === "ALREADY_PENDING"
        ) {
            showRequestSuccess();
            return;
        }

        showLoginMessage(
            result.message || "Unable to submit your access request."
        );

    } catch (error) {
        console.error("Access request error:", error);

        showLoginMessage(
            error.message || "Unable to submit your access request. Please try again."
        );

    } finally {
        requestAccessButton.disabled = false;
        requestAccessButton.textContent =
            requestAccessButton.dataset.idleLabel || "Request Access";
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

requestAccessButton.addEventListener("click", handleRequestAccess);

document.addEventListener("DOMContentLoaded", async () => {
    await checkLoginSession();
    initializeGoogleSignIn();
});
