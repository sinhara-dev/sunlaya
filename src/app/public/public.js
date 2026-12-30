
import {
    renderHeader,
    initializeHeader
} from "./components/header/header.js";

import { renderFooter } from "./components/footer/footer.js";
import { initializeLanguage } from "./language/language.js";
import {
    renderBooking,
    initializeBooking
} from "./pages/booking/booking.js";

import {
    initializePublicNavigation
} from "./public-navigation.js";

import {
    loadStylesheets,
    unloadStylesheets
} from "../../foundation/styles/stylesheet-loader.js";

import { renderHome } from "./pages/home/home.js";
import {
    renderLogin,
    initializeLogin
} from "./pages/login/login.js";

const publicStylesheets = [
    "/src/app/public/public.css",
    "/src/app/public/components/header/header.css",
    "/src/app/public/components/footer/footer.css",
    "/src/app/public/pages/home/home.css",
    "/src/app/public/pages/booking/booking.css",
    "/src/app/public/pages/booking/calendar/calendar.css",
    "/src/app/public/pages/login/login.css",
    "/src/app/public/pages/booking/sessions/sessions.css",
    "/src/app/public/pages/booking/customer/customer.css",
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

function renderMyBookingsPlaceholder() {
    return `
        <main class="public-placeholder">
            <h1>My Bookings</h1>
            <p>Your bookings will appear here.</p>
        </main>
    `;
}


export async function initializePublic(container) {
    await loadStylesheets("public", publicStylesheets);

    const cleanupNavigation = initializePublicNavigation(
        container,
        {
            home: renderHome,
            booking: renderBooking,
            "my-bookings": renderMyBookingsPlaceholder,
            login: renderLogin
        },
        {
            booking: initializeBooking,
            login: initializeLogin
        }
    );

    return () => {
        cleanupNavigation?.();
        unloadStylesheets("public");
    };
}
