import {
    initializeAuth,
    resolveUserAccess,
    getCurrentUser
} from "./foundation/auth/auth.js";

import {
    loadStylesheets
} from "./foundation/styles/stylesheet-loader.js";

import "./foundation/pwa/install-prompt.js";

// ###############################################################
// Temporary local testing bypass. Never enable for production.
const DEV_DASHBOARD_BYPASS = false;

const IS_LOCAL_DEVELOPMENT =
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

//##################################################################    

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
    "/src/app/dashboard/tabs/more/more.css",
    "/src/app/dashboard/tabs/schedule/timetable/day/add-session/add-session.css",
    "/src/app/dashboard/tabs/schedule/timetable/day/session-list/session-list.css",
    "/src/app/dashboard/tabs/schedule/timetable/day/session-list/edit-session/edit-session.css",
    "/src/app/dashboard/tabs/schedule/timetable/day/session-list/delete-session/delete-session.css",
    "/src/app/dashboard/tabs/schedule/overrides/overrides.css",
    "/src/app/dashboard/tabs/schedule/overrides/calendar/calendar.css",
    "/src/app/dashboard/tabs/schedule/overrides/calendar/date/date.css",
    "/src/app/dashboard/tabs/schedule/overrides/calendar/date/close-day/close-day.css",
    "/src/app/dashboard/tabs/bookings/bookings.css",
    "/src/app/dashboard/tabs/bookings/sessions/sessions.css",
    "/src/app/dashboard/tabs/bookings/calendar/calendar.css",
    "/src/app/dashboard/tabs/bookings/customers/customers.css",
    "/src/app/dashboard/tabs/bookings/create/create-booking.css",
    "/src/app/dashboard/tabs/bookings/cancel/cancel-booking.css",
    "/src/app/dashboard/tabs/bookings/reschedule/reschedule-booking.css",

];

let initializing = false;

function isDashboardRoute() {
    return window.location.pathname.startsWith("/app");
}

function isStandaloneApp() {
    return (
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true
    );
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
        // Restore the existing Firebase Auth session.
        await initializeAuth();

        // Temporary development bypass.
        if (DEV_DASHBOARD_BYPASS && IS_LOCAL_DEVELOPMENT) {
            console.log("[MODE]: dev");
            const user = getCurrentUser();

            if (!user) {
                throw new Error(
                    "No Firebase user is signed in. Sign in once before using the development bypass."
                );
            }

            window.history.replaceState(null, "", "/app");

            await initializeDashboardApplication();

            hideAppEntry();
            return;
        }

        console.log("[MODE]: prod");

        const access = await resolveUserAccess();

        const dashboardRoute = isDashboardRoute();
        const loginRoute = window.location.pathname === "/login";

        const forcePublicRoute =
            new URLSearchParams(window.location.search).get("view") === "public";

        const standaloneApp = isStandaloneApp();

        console.log("[AUTH]", {
            authenticated: access.authenticated,
            canAccessDashboard: access.canAccessDashboard,
            status: access.status,
            standaloneApp,
            currentPath: window.location.pathname
        });

        const shouldOpenDashboard =
            access.canAccessDashboard &&
            !forcePublicRoute &&
            (dashboardRoute || loginRoute || standaloneApp);

        if (shouldOpenDashboard) {
            if (!dashboardRoute) {
                window.history.replaceState(null, "", "/app");
            }

            await initializeDashboardApplication();

        } else {
            if (dashboardRoute) {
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