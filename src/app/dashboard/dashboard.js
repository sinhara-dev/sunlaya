
import { navigation } from "../../foundation/navigation/navigation.js";

import { renderHome } from "./tabs/home/home.js";
import {
    renderSchedule,
    initializeSchedule
} from "./tabs/schedule/schedule.js";
import { renderBookings } from "./tabs/bookings/bookings.js";
import { renderMore } from "./tabs/more/more.js";

const routeContainer = document.getElementById("route-container");
const bottomNavigation = document.getElementById("bottom-navigation");

const tabRenderers = {
    home: renderHome,
    schedule: renderSchedule,
    bookings: renderBookings,
    more: renderMore
};

const tabInitializers = {
    schedule: initializeSchedule
};

const tabOrder = [
    "home",
    "schedule",
    "bookings",
    "more"
];

let previousActiveTab = null;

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
    if (!routeContainer || !bottomNavigation || !state) {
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

function initializeDashboard() {
    if (!routeContainer || !bottomNavigation) {
        console.error("Dashboard elements could not be found.");
        return;
    }

    bottomNavigation.addEventListener("click", handleTabClick);

    navigation.subscribe(renderCurrentScreen);

    navigation.start();
}

initializeDashboard();
