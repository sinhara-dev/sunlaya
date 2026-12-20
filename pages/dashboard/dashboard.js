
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


const loadingScreen = document.getElementById("dashboard-loading");
const dashboardApp = document.getElementById("dashboard-app");

const pageTitle = document.getElementById("page-title");
const pageSubtitle = document.getElementById("page-subtitle");

const sidebarUserName = document.getElementById("sidebar-user-name");
const sidebarUserRole = document.getElementById("sidebar-user-role");
const headerUserName = document.getElementById("header-user-name");

const userAvatar = document.getElementById("user-avatar");
const headerAvatar = document.getElementById("header-avatar");

const moreOptions = document.getElementById("more-options");

let currentUser = null;


// =========================================
// INITIALIZE DASHBOARD
// =========================================

async function initializeDashboard() {
    const token = getSessionToken();

    if (!token) {
        redirectToEntry();
        return;
    }

    try {
        const result = await validateSession(token);

        currentUser = result.user;

        initializeUserInterface();
        initializeNavigation();
        initializeLogout();

        loadingScreen.hidden = true;
        dashboardApp.hidden = false;

        initHome(
            document.getElementById("home-root")
        );

        initSchedule(
            document.getElementById("schedule-root")
        );

        initBookings(
            document.getElementById("bookings-root")
        );

    } catch (error) {
        console.error("Dashboard authentication failed:", error);

        if (isSessionInvalidError(error)) {
            clearSession();
            redirectToEntry();
            return;
        }

        // A network or unexpected backend error is not proof
        // that the stored session is invalid.
        loadingScreen.innerHTML = `
            <p>Unable to verify your session.</p>
            <p>Please check your internet connection and try again.</p>
            <button type="button" id="retry-authentication">
                Retry
            </button>
        `;

        document
            .getElementById("retry-authentication")
            .addEventListener("click", initializeDashboard);
    }
}


// =========================================
// REDIRECT
// =========================================

function redirectToEntry() {
    window.location.replace("../../index.html");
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


    renderMoreOptions();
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
// MORE OPTIONS
// =========================================

function renderMoreOptions() {

    const isAdmin = currentUser.role === "ADMIN";

    const options = [];

    if (isAdmin) {
        options.push({
            label: "Staff Management",
            view: "staff"
        });

        options.push({
            label: "Application Settings",
            view: "settings"
        });
    }

    options.push({
        label: "My Profile",
        view: "profile"
    });

    options.push({
        label: "Visit Website",
        url: "../../index.html?view=public",
        external: true
    });

    moreOptions.innerHTML = options.map(option => `
        <a
            href="${option.url || "#"}"
            class="more-option"
            ${option.external ? 'data-external="true"' : `data-option="${option.view}"`}
        >
            <span>${option.label}</span>
            <span>→</span>
        </a>
    `).join("");

    moreOptions.querySelectorAll("[data-option]").forEach(item => {

        item.addEventListener("click", event => {
            event.preventDefault();

            const option = item.dataset.option;

            alert(`${option} will be implemented next.`);
        });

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

initializeDashboard();
