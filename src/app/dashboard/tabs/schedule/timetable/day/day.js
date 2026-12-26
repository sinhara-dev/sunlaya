
import { navigation } from "../../../../../../foundation/navigation/navigation.js";

import {
    getSessionsForWeekday
} from "../../../../../../domain/timetable/timetable-service.js";

const weekdays = {
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
    sunday: "Sunday"
};

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function renderSkeleton() {
    return `
        <div class="day-session-skeleton-list">
            ${Array.from({ length: 2 }, () => `
                <div class="day-session-skeleton">
                    <div class="skeleton-line skeleton-session-name"></div>
                    <div class="skeleton-line skeleton-session-time"></div>
                    <div class="skeleton-line skeleton-session-price"></div>
                </div>
            `).join("")}
        </div>
    `;
}

function renderSessions(sessions) {
    if (!sessions.length) {
        return `
            <div class="day-empty-state">
                <p>No sessions added for this day yet.</p>
            </div>
        `;
    }

    return `
        <div class="day-session-list">
            ${sessions.map(session => `
                <article class="day-session-item">
                    <div class="day-session-info">
                        <h3>${escapeHTML(session.name)}</h3>

                        <p>
                            ${escapeHTML(session.startTime)}
                            – ${escapeHTML(session.endTime)}
                        </p>
                    </div>

                    <div class="day-session-price">
                        ${escapeHTML(session.price)}
                    </div>
                </article>
            `).join("")}
        </div>
    `;
}

function renderError() {
    return `
        <div class="day-error">
            <p>Unable to load sessions.</p>

            <button type="button" data-retry-day>
                Try again
            </button>
        </div>
    `;
}

export function renderDay() {
    const { params } = navigation.getCurrentRoute() ?? {};
    const weekday = params?.weekday;
    const weekdayName = weekdays[weekday];

    if (!weekdayName) {
        return `
            <section class="day-page">
                <p>Invalid weekday.</p>
            </section>
        `;
    }

    return `
        <section class="day-page">
            <div class="day-header">
                <h2 class="day-title">${weekdayName}</h2>

                <p class="day-description">
                    Manage sessions scheduled for ${weekdayName}.
                </p>
            </div>

            <div data-day-content>
                ${renderSkeleton()}
            </div>

            <div class="day-actions">
                <button
                    class="day-add-session-button"
                    type="button"
                    disabled
                >
                    + Add Session
                </button>
            </div>
        </section>
    `;
}

export async function initializeDay(container) {
    const content = container.querySelector("[data-day-content]");

    if (!content) {
        return;
    }

    const { params } = navigation.getCurrentRoute() ?? {};
    const weekday = params?.weekday;

    async function load() {
        content.innerHTML = renderSkeleton();

        try {
            const sessions = await getSessionsForWeekday(weekday);

            if (!content.isConnected) {
                return;
            }

            content.innerHTML = renderSessions(sessions);
        } catch (error) {
            console.error("Unable to load weekday sessions:", error);

            if (!content.isConnected) {
                return;
            }

            content.innerHTML = renderError();

            content.querySelector("[data-retry-day]")
                ?.addEventListener("click", load);
        }
    }

    await load();
}
