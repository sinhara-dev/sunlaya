
import {
    getCurrentUser,
    resolveUserAccess,
    signInWithGoogle
} from "../../../../foundation/auth/auth.js";

import {
    requestStaffAccess
} from "./login-service.js";

const LOGIN_STATES = {
    LOADING: "loading",
    SIGN_IN: "sign-in",
    ACCESS_REQUIRED: "access-required",
    PENDING: "pending",
    REJECTED: "rejected",
    INACTIVE: "inactive"
};

export function renderLogin() {
    return `
        <main class="login-page">
            <section class="login-section">
                <div class="login-card">

                    <span class="login-eyebrow">
                        SUNLAYA MANAGEMENT
                    </span>

                    <div id="login-loading" class="login-loading">
                        <div class="skeleton login-skeleton-heading"></div>
                        <div class="skeleton login-skeleton-description"></div>
                        <div class="skeleton login-skeleton-description short"></div>
                        <div class="skeleton login-skeleton-button"></div>
                    </div>

                    <div id="login-sign-in" hidden>
                        <h1>Welcome Back</h1>

                        <p class="login-description">
                            Sign in to access the Sunlaya management dashboard.
                        </p>

                        <div class="login-divider"></div>

                        <button
                            type="button"
                            id="google-sign-in-button"
                            class="google-sign-in-button"
                        >
                            <svg
                                viewBox="0 0 48 48"
                                aria-hidden="true"
                                class="google-icon"
                            >
                                <path fill="#EA4335"
                                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                                <path fill="#4285F4"
                                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.91c-.58 2.96-2.26 5.48-4.73 7.18l7.65 5.94c4.47-4.13 7.15-10.2 7.15-17.59z"/>
                                <path fill="#FBBC05"
                                    d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z"/>
                                <path fill="#34A853"
                                    d="M24 48c6.48 0 11.93-2.13 15.9-5.81l-7.65-5.94c-2.13 1.43-4.87 2.28-8.25 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48z"/>
                            </svg>

                            <span>Continue with Google</span>
                        </button>
                    </div>

                    <div id="login-access-required" hidden>
                        <h1>Access Required</h1>

                        <p class="login-description">
                            This Google account does not currently have
                            permission to access the Sunlaya management system.
                        </p>

                        <button
                            type="button"
                            id="request-access-button"
                            class="login-primary-button"
                        >
                            Request Access
                        </button>
                    </div>

                    <div id="login-pending" hidden>
                        <div class="login-state-icon success">
                            <span aria-hidden="true">✓</span>
                        </div>

                        <h1>Request Forwarded</h1>

                        <p class="login-description">
                            Your access request has been forwarded to the
                            administrator. You will be able to access the
                            staff dashboard once your request is approved.
                        </p>
                    </div>

                    <div id="login-rejected" hidden>
                        <div class="login-state-icon warning">
                            <span aria-hidden="true">!</span>
                        </div>

                        <h1>Request Rejected</h1>

                        <p class="login-description">
                            Your previous staff access request was rejected
                            by the administrator. You may submit a new
                            request for review.
                        </p>

                        <button
                            type="button"
                            id="request-access-again-button"
                            class="login-primary-button"
                        >
                            Request Access Again
                        </button>
                    </div>

                    <div id="login-inactive" hidden>
                        <div class="login-state-icon warning">
                            <span aria-hidden="true">!</span>
                        </div>

                        <h1>Account Inactive</h1>

                        <p class="login-description">
                            Your Sunlaya account is currently inactive.
                            Please contact the administrator for assistance.
                        </p>
                    </div>

                    <p
                        id="login-message"
                        class="login-message"
                        aria-live="polite"
                    ></p>

                    <p class="login-note">
                        Access is restricted to authorised Sunlaya staff.
                    </p>

                    <a href="/" class="login-back-link">
                        ← Back to website
                    </a>

                </div>
            </section>
        </main>
    `;
}

export function initializeLogin(container) {
    const elements = {
        loading: container.querySelector("#login-loading"),
        signIn: container.querySelector("#login-sign-in"),
        accessRequired: container.querySelector("#login-access-required"),
        pending: container.querySelector("#login-pending"),
        rejected: container.querySelector("#login-rejected"),
        inactive: container.querySelector("#login-inactive"),

        signInButton: container.querySelector("#google-sign-in-button"),
        requestButton: container.querySelector("#request-access-button"),
        requestAgainButton: container.querySelector(
            "#request-access-again-button"
        ),

        message: container.querySelector("#login-message")
    };

    let active = true;
    let submitting = false;

    function setState(state) {
        const states = {
            [LOGIN_STATES.LOADING]: elements.loading,
            [LOGIN_STATES.SIGN_IN]: elements.signIn,
            [LOGIN_STATES.ACCESS_REQUIRED]: elements.accessRequired,
            [LOGIN_STATES.PENDING]: elements.pending,
            [LOGIN_STATES.REJECTED]: elements.rejected,
            [LOGIN_STATES.INACTIVE]: elements.inactive
        };

        Object.entries(states).forEach(([key, element]) => {
            element.hidden = key !== state;
        });

        elements.message.textContent = "";
    }

    function showError(message) {
        elements.message.textContent = message;
    }

    function getFriendlyError(error) {
        switch (error.code) {
            case "auth/popup-closed-by-user":
                return "Sign-in was cancelled. You can try again.";

            case "auth/popup-blocked":
                return "Your browser blocked the sign-in window. Please allow popups and try again.";

            case "auth/network-request-failed":
                return "Unable to connect. Please check your internet connection.";

            case "auth/unauthorized-domain":
                return "This website domain is not authorized for Firebase sign-in.";

            default:
                return error.message ||
                    "Something went wrong. Please try again.";
        }
    }

    async function displayAccountState() {
        const access = await resolveUserAccess();

        if (!active) return;

        if (access.canAccessDashboard) {
            window.location.replace("/app");
            return;
        }

        switch (access.status) {
            case "NOT_REGISTERED":
                setState(LOGIN_STATES.ACCESS_REQUIRED);
                break;

            case "PENDING":
                setState(LOGIN_STATES.PENDING);
                break;

            case "REJECTED":
                setState(LOGIN_STATES.REJECTED);
                break;

            case "INACTIVE":
                setState(LOGIN_STATES.INACTIVE);
                break;

            default:
                setState(LOGIN_STATES.SIGN_IN);
        }
    }

    async function handleGoogleSignIn() {
        if (submitting) return;

        submitting = true;
        setState(LOGIN_STATES.LOADING);

        try {
            await signInWithGoogle();
            await displayAccountState();
        } catch (error) {
            console.error("Google sign-in failed:", error);

            if (active) {
                setState(LOGIN_STATES.SIGN_IN);
                showError(getFriendlyError(error));
            }
        } finally {
            submitting = false;
        }
    }

    async function handleRequestAccess() {
        if (submitting) return;

        if (!getCurrentUser()) {
            setState(LOGIN_STATES.SIGN_IN);
            showError("Please sign in with Google again.");
            return;
        }

        submitting = true;
        setState(LOGIN_STATES.LOADING);

        try {
            const result = await requestStaffAccess();

            if (!active) return;

            if (
                result.status === "REQUEST_SUBMITTED" ||
                result.status === "ALREADY_PENDING"
            ) {
                setState(LOGIN_STATES.PENDING);
                return;
            }

            if (result.status === "ALREADY_ACTIVE") {
                window.location.replace("/app");
                return;
            }

            if (result.status === "INACTIVE") {
                setState(LOGIN_STATES.INACTIVE);
                return;
            }

            setState(LOGIN_STATES.ACCESS_REQUIRED);
            showError("Unable to submit your access request. Please try again.");

        } catch (error) {
            console.error("Access request failed:", error);

            if (active) {
                setState(LOGIN_STATES.ACCESS_REQUIRED);
                showError(getFriendlyError(error));
            }
        } finally {
            submitting = false;
        }
    }

    elements.signInButton.addEventListener(
        "click",
        handleGoogleSignIn
    );

    elements.requestButton.addEventListener(
        "click",
        handleRequestAccess
    );

    elements.requestAgainButton.addEventListener(
        "click",
        handleRequestAccess
    );

    async function initialize() {
        setState(LOGIN_STATES.LOADING);

        try {
            if (getCurrentUser()) {
                await displayAccountState();
            } else {
                setState(LOGIN_STATES.SIGN_IN);
            }
        } catch (error) {
            console.error("Login initialization failed:", error);

            if (active) {
                setState(LOGIN_STATES.SIGN_IN);
                showError(
                    "Unable to check your account. Please refresh and try again."
                );
            }
        }
    }

    initialize();

    return () => {
        active = false;

        elements.signInButton.removeEventListener(
            "click",
            handleGoogleSignIn
        );

        elements.requestButton.removeEventListener(
            "click",
            handleRequestAccess
        );

        elements.requestAgainButton.removeEventListener(
            "click",
            handleRequestAccess
        );
    };
}
