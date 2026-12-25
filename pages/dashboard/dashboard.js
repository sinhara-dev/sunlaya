
import {
    getSessionToken,
    validateSession,
    isSessionInvalidError,
    clearSession,
    logout
} from "../../shared/js/auth.js";

import { initHome } from "./modules/home/home.js";
import { initSchedule } from "./modules/schedule/schedule.js";
import { initBookings } from "./modules/bookings/bookings.js";
import { initMore } from "./modules/more/more.js";


const entryScreen = document.getElementById("dashboard-entry");
const dashboardApp = document.getElementById("dashboard-app");

const entryError = document.getElementById("dashboard-entry-error");
const entryErrorMessage = document.getElementById(
    "dashboard-entry-error-message"
);
const retryButton = document.getElementById("dashboard-entry-retry");

let validationInProgress = false;

const pageTitle = document.getElementById("page-title");
const pageSubtitle = document.getElementById("page-subtitle");

const sidebarUserName = document.getElementById("sidebar-user-name");
const sidebarUserRole = document.getElementById("sidebar-user-role");
const headerUserName = document.getElementById("header-user-name");

const userAvatar = document.getElementById("user-avatar");
const headerAvatar = document.getElementById("header-avatar");

const moreOptions = document.getElementById("more-options");

let currentUser = null;
let homeController = null;
let scheduleController = null;
let bookingsController = null;
let moreController = null;

const internalNavigationStacks = {
    schedule: ["overview"],
    more: ["options"]
};

let currentDashboardRoute = {
    view: "home",
    scheduleScreen: "overview",
    moreScreen: "options"
};

const DASHBOARD_HISTORY_KEY = "sunlayaDashboard";
const dashboardHistoryUrl = window.location.href;
// =========================================
// INITIALIZE DASHBOARD
// =========================================

async function initializeDashboard() {
    if (validationInProgress) return;

    const token = getSessionToken();

    if (!token) {
        redirectToLogin();
        return;
    }

    validationInProgress = true;

    entryError.hidden = true;
    retryButton.disabled = true;

    try {
        const result = await validateSession(token);

        currentUser = result.user;

        initializeUserInterface();
        initializeNavigation();
        initializeLogout();

        // Reveal the dashboard only after authentication succeeds.
        dashboardApp.hidden = false;
        entryScreen.hidden = true;

        homeController = initHome(
            document.getElementById("home-root")
        );

        scheduleController = initSchedule(
            document.getElementById("schedule-root"),
            {
                onNavigate: (screen) => {
                    pushInternalScreen("schedule", screen);
                },
                onBack: () => {
                    popInternalScreen("schedule");
                }
            }
        );

        bookingsController = initBookings(
            document.getElementById("bookings-root")
        );

        moreController = initMore(
            document.querySelector('[data-section="more"]'),
            currentUser,
            {
                onNavigate: (screen) => {
                    pushInternalScreen("more", screen);
                },
                onBack: () => {
                    popInternalScreen("more");
                }
            }
        );

        initializeDashboardHistory();

    } catch (error) {
        console.error("Dashboard authentication failed:", error);

        if (isSessionInvalidError(error)) {
            clearSession();
            redirectToLogin();
            return;
        }

        // Preserve the token on network or unexpected errors.
        entryErrorMessage.textContent =
            "Unable to verify your session. Please check your connection and try again.";

        entryError.hidden = false;

    } finally {
        validationInProgress = false;
        retryButton.disabled = false;
    }
}


// =========================================
// REDIRECT
// =========================================

function redirectToLogin() {
    window.location.replace("../login/login.html");
}


// =========================================
// USER INTERFACE
// =========================================

function initializeUserInterface() {

    const name = currentUser.name || currentUser.email;
    const role = currentUser.role;

    sidebarUserName.textContent = name;
    sidebarUserRole.textContent = role.toLowerCase();

    headerUserName.textContent = name;

    const initial = name.charAt(0).toUpperCase();

    userAvatar.textContent = initial;
    headerAvatar.textContent = initial;

}


// =========================================
// NAVIGATION
// =========================================

function initializeNavigation() {

    const navigationButtons = document.querySelectorAll(
        ".dashboard-app [data-view]"
    );

    navigationButtons.forEach(button => {
        button.addEventListener("click", () => {
            switchTab(button.dataset.view);
        });
    });

    document.querySelectorAll("[data-navigate]").forEach(button => {
        button.addEventListener("click", () => {
            switchTab(button.dataset.navigate);
        });
    });

}


// =========================================
// BROWSER HISTORY
// =========================================

function createDashboardHistoryState(route) {
    return {
        [DASHBOARD_HISTORY_KEY]: true,
        view: route.view,
        scheduleScreen: route.scheduleScreen || "overview",
        moreScreen: route.moreScreen || "options"
    };
}


function initializeDashboardHistory() {

    history.replaceState(
        createDashboardHistoryState(currentDashboardRoute),
        "",
        dashboardHistoryUrl
    );

    window.addEventListener("popstate", handleDashboardPopState);
}


function getRootRoute(viewName) {
    return {
        view: viewName,
        scheduleScreen: "overview",
        moreScreen: "options"
    };
}


function switchTab(viewName) {
    if (!document.querySelector(`[data-section="${viewName}"]`)) {
        return;
    }

    // Clicking the already active tab does not reset its screen.
    if (currentDashboardRoute.view === viewName) {
        return;
    }

    const previousView = currentDashboardRoute.view;

    // Reset the internal navigation stack of the tab being left.
    if (previousView === "schedule") {
        internalNavigationStacks.schedule = ["overview"];
    } else if (previousView === "more") {
        internalNavigationStacks.more = ["options"];
    }

    // Every newly opened tab starts at its root.
    if (viewName === "schedule") {
        internalNavigationStacks.schedule = ["overview"];
    } else if (viewName === "more") {
        internalNavigationStacks.more = ["options"];
    }

    const nextRoute = getRootRoute(viewName);

    currentDashboardRoute = nextRoute;

    // Only bottom-tab changes create browser-history entries.
    history.pushState(
        createDashboardHistoryState(nextRoute),
        "",
        dashboardHistoryUrl
    );

    showView(viewName, {
        scheduleScreen: "overview",
        moreScreen: "options"
    });
}


function pushInternalScreen(viewName, screen) {
    if (currentDashboardRoute.view !== viewName) {
        return;
    }

    const stack = internalNavigationStacks[viewName];

    if (!stack || !screen) {
        return;
    }

    const currentScreen = stack[stack.length - 1];

    if (currentScreen === screen) {
        return;
    }

    // If the destination is the previous screen, this is a
    // backward navigation, not a new forward navigation.
    if (
        stack.length > 1 &&
        stack[stack.length - 2] === screen
    ) {
        stack.pop();
    } else {
        stack.push(screen);
    }

    if (viewName === "schedule") {
        currentDashboardRoute.scheduleScreen = screen;
    } else {
        currentDashboardRoute.moreScreen = screen;
    }
}


function restoreInternalScreen(viewName, screen) {
    if (viewName === "schedule") {
        currentDashboardRoute.scheduleScreen = screen;
        scheduleController?.restore(screen);
    } else if (viewName === "more") {
        currentDashboardRoute.moreScreen = screen;
        moreController?.restore(screen);
    }
}


function popInternalScreen(viewName) {
    if (currentDashboardRoute.view !== viewName) {
        return;
    }

    const stack = internalNavigationStacks[viewName];

    if (!stack || stack.length <= 1) {
        return;
    }

    stack.pop();

    restoreInternalScreen(
        viewName,
        stack[stack.length - 1]
    );
}


function handleDashboardPopState(event) {
    const activeView = currentDashboardRoute.view;
    const activeStack = internalNavigationStacks[activeView];

    // Internal screens take priority over browser tab history.
    if (activeStack && activeStack.length > 1) {
        activeStack.pop();

        const previousScreen = activeStack[activeStack.length - 1];

        restoreInternalScreen(activeView, previousScreen);

        // Restore the current tab's history position.
        // This also discards the Forward entry, which we don't need.
        history.pushState(
            createDashboardHistoryState(
                getRootRoute(activeView)
            ),
            "",
            dashboardHistoryUrl
        );

        return;
    }

    // At the tab root, accept the browser's previous tab entry.
    const previousState = event.state;

    if (previousState?.[DASHBOARD_HISTORY_KEY]) {
        const previousView = previousState.view || "home";

        if (previousView === "schedule") {
            internalNavigationStacks.schedule = ["overview"];
        } else if (previousView === "more") {
            internalNavigationStacks.more = ["options"];
        }

        currentDashboardRoute = getRootRoute(previousView);

        showView(previousView, {
            scheduleScreen: "overview",
            moreScreen: "options"
        });
    }

    // No dashboard state means we have reached the browser/OS
    // boundary. Do not push another history entry or trap Back.
}

// =========================================
// SHOW VIEW
// =========================================

function showView(viewName, options = {}) {

    const {
        scheduleScreen = currentDashboardRoute.scheduleScreen || "overview",
        moreScreen = currentDashboardRoute.moreScreen || "options"
    } = options;

    const view = document.querySelector(
        `[data-section="${viewName}"]`
    );

    if (!view) return;

    const nextRoute = {
        view: viewName,
        scheduleScreen,
        moreScreen
    };

    currentDashboardRoute = {
        view: viewName,
        scheduleScreen,
        moreScreen
    };

    document.querySelectorAll(".dashboard-view").forEach(section => {
        section.classList.remove("active");
    });

    view.classList.add("active");

    if (viewName === "schedule") {
        scheduleController?.restore(
            currentDashboardRoute.scheduleScreen
        );
    }

    if (viewName === "more") {
        moreController?.restore(
            currentDashboardRoute.moreScreen
        );
    }

    if (viewName === "home") {
        homeController?.refresh();
    }

    if (viewName === "bookings") {
        bookingsController?.refresh();
    }

    document.querySelectorAll("[data-view]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.view === viewName
        );
    });

    const pageDetails = {
        home: {
            title: "Dashboard",
            subtitle: "Here's what's happening at Sunlaya today."
        },
        schedule: {
            title: "Schedule",
            subtitle: "Manage weekly timetables and date-specific sessions."
        },
        bookings: {
            title: "Bookings",
            subtitle: "Manage customer sessions and appointments."
        },
        more: {
            title: "More",
            subtitle: "Additional account and application options."
        }
    };

    const currentPage = pageDetails[viewName] || pageDetails.home;

    pageTitle.textContent = currentPage.title;
    pageSubtitle.textContent = currentPage.subtitle;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// =========================================
// LOGOUT
// =========================================

function initializeLogout() {

    const logoutButton = document.getElementById("logout-button");

    logoutButton.addEventListener("click", async () => {

        logoutButton.disabled = true;

        try {
            await logout();
        } catch (error) {
            console.error("Logout failed:", error);
        }

        window.location.replace("../../index.html");

    });

}


// =========================================
// START
// =========================================

retryButton.addEventListener("click", initializeDashboard);

initializeDashboard();
