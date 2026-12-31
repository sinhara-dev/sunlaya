
import {
    renderAvailableSessionCard,
    renderBookedSessionCard
} from "./session-card.js";

import {
    renderSessionSkeletons
} from "../shared/skeleton.js";

function formatSelectedDate(date) {
    const parsed = new Date(`${date}T12:00:00`);

    return new Intl.DateTimeFormat("en", {
        weekday: "long",
        day: "numeric",
        month: "long"
    }).format(parsed);
}

export function renderSessionsView() {
    return `
        <section class="booking-sessions">
            <div class="booking-sessions-header">
                <div>
                    <h2 class="booking-section-title">
                        Sessions
                    </h2>

                    <p class="booking-section-description"
                       data-sessions-date>
                    </p>
                </div>

                <button
                    type="button"
                    class="booking-sessions-refresh"
                    data-sessions-refresh
                    aria-label="Refresh sessions"
                    title="Refresh"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 7v5h-5"/>
                        <path d="M4 17v-5h5"/>
                        <path d="M5.64 9a7 7 0 0 1 11.55-2.6L20 12"/>
                        <path d="M4 12l2.81 5.6A7 7 0 0 0 18.36 15"/>
                    </svg>
                </button>
            </div>

            <div class="booking-sessions-content"
                 data-sessions-content>
            </div>
        </section>
    `;
}

export function renderSessionsLoading(container) {
    container.innerHTML = renderSessionSkeletons(3);
}

export function renderSessionsError(container, message) {
    container.innerHTML = `
        <div class="booking-sessions-empty">
            <div class="booking-sessions-empty-icon">
                !
            </div>

            <h3>Couldn't load sessions</h3>

            <p>${escapeHTML(message)}</p>

            <button
                type="button"
                class="booking-sessions-retry"
                data-sessions-retry
            >
                Try again
            </button>
        </div>
    `;
}

export function renderSessionsEmpty(container, message) {
    container.innerHTML = `
        <div class="booking-sessions-empty">
            <h3>No sessions scheduled</h3>
            <p>${escapeHTML(message)}</p>
        </div>
    `;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

export function renderSessions(container, date, data) {
    const activeBookings = data.bookings
        .filter(booking => (booking.status ?? "CONFIRMED") === "CONFIRMED")
        .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const availableSessions = data.sessions
        .filter(session => !session.isBooked)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const formattedDate = formatSelectedDate(date);

    const content = [];

    if (activeBookings.length) {
        content.push(`
            <div class="booking-session-group">
                <div class="booking-session-group-header">
                    <h3>Booked sessions</h3>
                    <span>${activeBookings.length}</span>
                </div>

                <div class="booking-session-list">
                    ${activeBookings.map(renderBookedSessionCard).join("")}
                </div>
            </div>
        `);
    }

    if (availableSessions.length) {
        content.push(`
            <div class="booking-session-group">
                <div class="booking-session-group-header">
                    <h3>Available sessions</h3>
                    <span>${availableSessions.length}</span>
                </div>

                <div class="booking-session-list">
                    ${availableSessions.map(renderAvailableSessionCard).join("")}
                </div>
            </div>
        `);
    }

    if (!content.length) {
        renderSessionsEmpty(
            container,
            `There are no sessions scheduled for ${formattedDate}.`
        );

        return;
    }

    container.innerHTML = content.join("");
}
