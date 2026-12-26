import {
    initializeAuth,
    resolveUserAccess
} from "./foundation/auth/auth.js";

import {
    loadStylesheets
} from "./foundation/styles/stylesheet-loader.js";

const app = document.getElementById("app");
const appEntry = document.getElementById("app-entry");
const appEntryError = document.getElementById("app-entry-error");
const appEntryErrorMessage = document.getElementById(
    "app-entry-error-message"
);
const retryButton = document.getElementById("app-entry-retry");

const dashboardStylesheets = [
    "/src/app/dashboard/dashboard.css",
    "/src/app/dashboard/bottom-navigation.css",
    "/src/app/dashboard/tabs/home/home.css",
    "/src/app/dashboard/tabs/schedule/schedule.css",
    "/src/app/dashboard/tabs/schedule/timetable/timetable.css",
    "/src/app/dashboard/tabs/schedule/timetable/day/day.css",
    "/src/app/dashboard/tabs/schedule/timetable/weekday-list/weekday-list.css",
    "/src/app/dashboard/tabs/bookings/bookings.css",
    "/src/app/dashboard/tabs/more/more.css"
];

let initializing = false;

function isDashboardRoute() {
    return window.location.pathname.startsWith("/app");
}

function showInitializationError(error) {
    console.error("Application initialization failed:", error);

    if (appEntryErrorMessage) {
        appEntryErrorMessage.textContent =
            "Unable to initialize the application. Please try again.";
    }

    if (appEntryError) {
        appEntryError.hidden = false;
    }
}

function hideAppEntry() {
    if (appEntry) {
        appEntry.hidden = true;
    }
}

async function initializeApplication() {
    if (initializing) {
        return;
    }

    initializing = true;

    if (appEntryError) {
        appEntryError.hidden = true;
    }

    try {
        // 1. Restore Firebase authentication state.
        await initializeAuth();

        // 2. Resolve the signed-in user's dashboard access.
        const access = await resolveUserAccess();

        // 3. Decide which application should be displayed.
        if (access.canAccessDashboard) {
            await initializeDashboardApplication();
        } else {
            // A visitor or unauthorized user must not remain
            // on a protected dashboard URL.
            if (isDashboardRoute()) {
                window.history.replaceState(null, "", "/");
            }

            await initializePublicApplication();
        }

        hideAppEntry();
    } catch (error) {
        showInitializationError(error);
    } finally {
        initializing = false;
    }
}

async function initializeDashboardApplication() {
    await loadStylesheets("dashboard", dashboardStylesheets);

    const { initializeDashboard } = await import(
        "./app/dashboard/dashboard.js"
    );

    initializeDashboard(app);
}

async function initializePublicApplication() {
    // Public application styles and initialization will be added
    // when we implement the public website.
    const { initializePublic } = await import(
        "./app/public/public.js"
    );

    initializePublic(app);
}

retryButton?.addEventListener("click", () => {
    // A full reload gives us a clean application state if an earlier
    // initialization attempt failed partway through.
    window.location.reload();
});

initializeApplication();