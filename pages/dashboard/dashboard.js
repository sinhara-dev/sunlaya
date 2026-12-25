
import {
    getSessionToken,
    validateSession,
    isSessionInvalidError,
    clearSession,
    logout
} from "../../shared/js/auth.js";

import { initHome } from "./modules/home.js";
import { initSchedule } from "./modules/schedule.js";
import { initBookings } from "./modules/bookings.js";
import { initMore } from "./modules/more.js";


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

        initSchedule(
            document.getElementById("schedule-root")
        );

        initBookings(
            document.getElementById("bookings-root")
        );

        initMore(
            document.querySelector('[data-section="more"]'),
            currentUser
        );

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
            showView(button.dataset.view);
        });

    });

    document.querySelectorAll("[data-navigate]").forEach(button => {

        button.addEventListener("click", () => {
            showView(button.dataset.navigate);
        });

    });

}


function showView(viewName) {

    const view = document.querySelector(
        `[data-section="${viewName}"]`
    );

    if (!view) return;

    document.querySelectorAll(".dashboard-view").forEach(section => {
        section.classList.remove("active");
    });

    view.classList.add("active");
    if (viewName === "home") {
        homeController?.refresh();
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
