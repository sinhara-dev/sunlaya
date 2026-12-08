const GOOGLE_CLIENT_ID = "382055113607-tsn501fgtlisnflhf7ldeg87mh8f32n5.apps.googleusercontent.com";

const googleButton = document.getElementById("google-signin-button");
const loginMessage = document.getElementById("login-message");


function showLoginMessage(message) {
    loginMessage.textContent = message;
}


const API_URL = "https://script.google.com/macros/s/AKfycbyMwfD2l4a9KFChLBLnYWBz13xqWgE4saYC0vn8yP_Th98kVrPEt426O9pMPZn2rMzZwQ/exec";


async function handleGoogleCredential(response) {

    if (!response || !response.credential) {
        showLoginMessage("Google sign-in failed. Please try again.");
        return;
    }

    showLoginMessage("Verifying your account...");

    try {

        const apiResponse = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },
            body: JSON.stringify({
                action: "login",
                idToken: response.credential
            })
        });

        const result = await apiResponse.json();

        if (!result.success) {
            throw new Error(result.error.message);
        }

        const session = result.data;

        // Store our application session, NOT Google's ID token.
        localStorage.setItem(
            "sunlaya_session",
            session.token
        );

        // Optional display information. Never trust this for authorization.
        localStorage.setItem(
            "sunlaya_user",
            JSON.stringify(session.user)
        );

        window.location.href = "../dashboard/dashboard.html";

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


// Render after the Google library has loaded.
initializeGoogleSignIn();