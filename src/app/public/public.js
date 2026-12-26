
import {
    renderHeader,
    initializeHeader
} from "./components/header/header.js";

import { renderFooter } from "./components/footer/footer.js";
import { initializeLanguage } from "./language/language.js";

import {
    initializePublicNavigation
} from "./public-navigation.js";

import {
    loadStylesheets,
    unloadStylesheets
} from "../../foundation/styles/stylesheet-loader.js";

import { renderHome } from "./pages/home/home.js";

const publicStylesheets = [
    "/src/app/public/public.css",
    "/src/app/public/components/header/header.css",
    "/src/app/public/components/footer/footer.css",
    "/src/app/public/pages/home/home.css"
];

export function renderPublicPage(container, pageContent) {
    container.innerHTML = `
        <div id="public-site">
            ${renderHeader()}
            ${pageContent}
            ${renderFooter()}
        </div>
    `;

    const publicSite = container.querySelector("#public-site");

    const cleanupHeader = initializeHeader(publicSite);
    const cleanupLanguage = initializeLanguage(publicSite);

    return () => {
        cleanupHeader?.();
        cleanupLanguage?.();
        container.innerHTML = "";
    };
}

function renderBookingPlaceholder() {
    return `
        <main class="public-placeholder">
            <h1>Booking</h1>
            <p>Booking page coming soon.</p>
        </main>
    `;
}

function renderLoginPlaceholder() {
    return `
        <main class="public-placeholder">
            <h1>Staff Login</h1>
            <p>Staff login page coming soon.</p>
        </main>
    `;
}

export async function initializePublic(container) {
    await loadStylesheets("public", publicStylesheets);

    const cleanupNavigation = initializePublicNavigation(
        container,
        {
            home: renderHome,
            booking: renderBookingPlaceholder,
            login: renderLoginPlaceholder
        }
    );

    return () => {
        cleanupNavigation?.();
        unloadStylesheets("public");
    };
}
