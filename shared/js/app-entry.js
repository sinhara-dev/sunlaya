
import {
    getSessionToken,
    validateSession,
    clearSession,
    isSessionInvalidError
} from "./auth.js";

const elements = {
    entry: document.getElementById("app-entry"),
    publicSite: document.getElementById("public-site"),
    error: document.getElementById("entry-error"),
    errorMessage: document.getElementById("entry-error-message"),
    retryButton: document.getElementById("entry-retry")
};

const VALIDATION_TIMEOUT = 15000;

let validationInProgress = false;

function showPublicWebsite() {
    elements.entry.hidden = true;
    elements.publicSite.hidden = false;

    // Initialize scroll effects after the homepage becomes visible.
    requestAnimationFrame(() => {
        import("./scroll-header.js");
    });
}

function showEntryError(message) {
    elements.errorMessage.textContent = message;
    elements.error.hidden = false;
}

async function validateExistingSession() {
    if (validationInProgress) {
        return;
    }

    const token = getSessionToken();

    // Customers without a stored token don't need a backend request.
    if (!token) {
        console.log("No session token found.");
        showPublicWebsite();
        return;
    }

    console.log("Validating existing session...");
    validationInProgress = true;
    elements.error.hidden = true;
    elements.retryButton.disabled = true;

    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
        controller.abort();
    }, VALIDATION_TIMEOUT);


    try {
        await validateSession(token, {
            signal: controller.signal
        });

        window.location.replace(
            "./pages/dashboard/dashboard.html"
        );

    } catch (error) {
        console.error("Entry session validation failed:", error);

        if (isSessionInvalidError(error)) {
            clearSession();
            showPublicWebsite();
            return;
        }

        showEntryError(
            error.name === "AbortError"
                ? "The server is taking too long to respond. Please try again."
                : "Unable to verify your session. Please check your connection and try again."
        );

    } finally {
        clearTimeout(timeoutId);
        validationInProgress = false;
        elements.retryButton.disabled = false;
    }
}

elements.retryButton.addEventListener(
    "click",
    validateExistingSession
);

const urlParams = new URLSearchParams(window.location.search);
const forcePublicView = urlParams.get("view") === "public";

if (forcePublicView) {
    showPublicWebsite();
} else {
    validateExistingSession();
}
