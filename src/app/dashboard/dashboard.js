import { navigation } from "../../foundation/navigation/navigation.js";

import { renderHome } from "./tabs/home/home.js";
import {
    renderSchedule,
    initializeSchedule
} from "./tabs/schedule/schedule.js";

import {
    renderBookings,
    initializeBookings
} from "./tabs/bookings/bookings.js";

import { renderMore } from "./tabs/more/more.js";

const tabRenderers = {
    home: renderHome,
    schedule: renderSchedule,
    bookings: renderBookings,
    more: renderMore
};

const tabInitializers = {
    schedule: initializeSchedule,
    bookings: initializeBookings
};

const tabOrder = [
    "home",
    "schedule",
    "bookings",
    "more"
];

let previousActiveTab = null;
let initialized = false;

let routeContainer = null;
let bottomNavigation = null;

function renderDashboardShell(app) {
    app.innerHTML = `
        <main id="app-content">
            <div id="route-container"></div>
        </main>

        <nav id="bottom-navigation" aria-label="Main navigation">
            <button class="nav-tab" data-tab="home" type="button">
                <span class="nav-tab-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <path d="m3 10 9-7 9 7"></path>
                        <path d="M5 9v12h14V9"></path>
                        <path d="M9 21v-7h6v7"></path>
                    </svg>
                </span>
                <span class="nav-tab-label">Home</span>
            </button>

            <button class="nav-tab" data-tab="schedule" type="button">
                <span class="nav-tab-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <rect x="3" y="5" width="18" height="16" rx="2"></rect>
                        <path d="M16 3v4M8 3v4M3 10h18"></path>
                    </svg>
                </span>
                <span class="nav-tab-label">Schedule</span>
            </button>

            <button class="nav-tab" data-tab="bookings" type="button">
                <span class="nav-tab-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <path d="M8 3h8l4 4v14H4V3z"></path>
                        <path d="M8 3v5h8V3M8 13h8M8 17h5"></path>
                    </svg>
                </span>
                <span class="nav-tab-label">Bookings</span>
            </button>

            <button class="nav-tab" data-tab="more" type="button">
                <span class="nav-tab-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <circle cx="5" cy="12" r="1"></circle>
                        <circle cx="12" cy="12" r="1"></circle>
                        <circle cx="19" cy="12" r="1"></circle>
                    </svg>
                </span>
                <span class="nav-tab-label">More</span>
            </button>
        </nav>
    `;

    routeContainer = app.querySelector("#route-container");
    bottomNavigation = app.querySelector("#bottom-navigation");
}

function getTransitionDirection(previousTab, nextTab) {
    if (!previousTab || previousTab === nextTab) {
        return null;
    }

    const previousIndex = tabOrder.indexOf(previousTab);
    const nextIndex = tabOrder.indexOf(nextTab);

    if (previousIndex === -1 || nextIndex === -1) {
        return null;
    }

    return nextIndex > previousIndex ? "right" : "left";
}

function animateScreen(direction) {
    routeContainer.classList.remove(
        "screen-enter-from-left",
        "screen-enter-from-right"
    );

    if (!direction) {
        return;
    }

    void routeContainer.offsetWidth;

    routeContainer.classList.add(
        direction === "right"
            ? "screen-enter-from-right"
            : "screen-enter-from-left"
    );
}

function updateActiveTab(activeTab) {
    const buttons = bottomNavigation.querySelectorAll("[data-tab]");

    buttons.forEach(button => {
        const isActive = button.dataset.tab === activeTab;

        button.classList.toggle("active", isActive);

        if (isActive) {
            button.setAttribute("aria-current", "page");
        } else {
            button.removeAttribute("aria-current");
        }
    });
}

function renderCurrentScreen(state) {
    if (!state) {
        return;
    }

    const activeTab = state.activeTab;
    const renderer = tabRenderers[activeTab];

    if (!renderer) {
        console.error(`No renderer registered for tab: ${activeTab}`);
        return;
    }

    const direction = getTransitionDirection(
        previousActiveTab,
        activeTab
    );

    routeContainer.innerHTML = renderer();

    animateScreen(direction);
    updateActiveTab(activeTab);

    previousActiveTab = activeTab;

    const initializer = tabInitializers[activeTab];

    if (initializer) {
        initializer(routeContainer);
    }
}

function handleTabClick(event) {
    const button = event.target.closest("[data-tab]");

    if (!button || !bottomNavigation.contains(button)) {
        return;
    }

    const tab = button.dataset.tab;

    if (!tabRenderers[tab]) {
        return;
    }

    navigation.switchTab(tab);
}

function initializeDashboardNavigation(container) {
    container.addEventListener("click", handleDashboardNavigation);
}

function handleDashboardNavigation(event) {
    const target = event.target.closest("a[data-route], [data-overrideDate]");

    if (!target || !event.currentTarget.contains(target)) {
        return;
    }
    
    // Allow browser-native behaviour for modified clicks.
    if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
    ) {
        return;
    }

    event.preventDefault();

    if (target.dataset.overridedate) {
        navigation.navigate("/app/schedule/overrides/date-editor", {
            date: target.dataset.overridedate
        });
        return;
    }    

    if (target.dataset.route) {
        navigation.navigate(target.dataset.route);
    }
}

export function initializeDashboard(app) {
    if (initialized) {
        return;
    }

    if (!app) {
        throw new Error("Dashboard root element was not provided.");
    }

    renderDashboardShell(app);

    if (!routeContainer || !bottomNavigation) {
        throw new Error("Dashboard elements could not be created.");
    }

    bottomNavigation.addEventListener("click", handleTabClick);


    navigation.subscribe(renderCurrentScreen);
    navigation.start();

    initializeDashboardNavigation(routeContainer);

    initialized = true;
}