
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

import {
    renderHome,
    initializeHome
} from "./pages/home/home.js";

import {
    renderLogin,
    initializeLogin
} from "./pages/login/login.js";

import {
    renderMyBookings,
    initializeMyBookings
} from "./pages/my-bookings/my-bookings.js";

const publicStylesheets = [
    "/src/app/public/public.css",
    "/src/app/public/components/header/header.css",
    "/src/app/public/components/footer/footer.css",
    "/src/app/public/pages/home/home.css",
    "/src/app/public/pages/booking/booking.css",
    "/src/app/public/pages/booking/calendar/styles/calendar.css",
    "/src/app/public/pages/login/login.css",
    "/src/app/public/pages/booking/sessions/sessions.css",
    "/src/app/public/pages/booking/customer/customer.css",
    "/src/app/public/pages/my-bookings/my-bookings.css",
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

export async function initializePublic(container) {
    await loadStylesheets("public", publicStylesheets);

    const cleanupNavigation = initializePublicNavigation(
        container,
        {
            home: renderHome,
            booking: renderBooking,
            "my-bookings": renderMyBookings,
            login: renderLogin
        },
        {
            home: initializeHome,
            booking: initializeBooking,
            "my-bookings": initializeMyBookings,
            login: initializeLogin
        }
    );

    return () => {
        cleanupNavigation?.();
        unloadStylesheets("public");
    };
}