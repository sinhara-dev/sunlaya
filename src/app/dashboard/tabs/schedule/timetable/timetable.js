
import {
    getWeeklyTimetable
} from "../../../../../domain/timetable/timetable-service.js";

import {
    renderWeekdayList
} from "./weekday-list/weekday-list.js";

function renderSkeleton() {
    return `
        <div class="weekday-list">
            ${Array.from({ length: 7 }, () => `
                <div class="weekday-skeleton">
                    <div class="skeleton-line skeleton-day-name"></div>

                    <div class="weekday-skeleton-meta">
                        <div class="skeleton-line skeleton-session-count"></div>
                        <div class="skeleton-circle"></div>
                    </div>
                </div>
            `).join("")}
        </div>
    `;
}

function renderError() {
    return `
        <div class="timetable-error">
            <p>Unable to load the weekly timetable.</p>

            <button
                type="button"
                data-retry-timetable
            >
                Try again
            </button>
        </div>
    `;
}

export function renderTimetable() {
    return `
        <section class="timetable">
            <div class="timetable-header">
                <h2 class="timetable-title">Weekly Timetable</h2>

                <p class="timetable-description">
                    View and manage your weekly sessions.
                </p>
            </div>

            <div data-timetable-content>
                ${renderSkeleton()}
            </div>
        </section>
    `;
}

export async function initializeTimetable(container) {
    const content = container.querySelector("[data-timetable-content]");

    if (!content) {
        return;
    }

    async function load() {
        content.innerHTML = renderSkeleton();

        try {
            const timetable = await getWeeklyTimetable();

            // The user may have navigated away while loading.
            if (!content.isConnected) {
                return;
            }

            content.innerHTML = renderWeekdayList(timetable);
        } catch (error) {
            console.error("Unable to load timetable:", error);

            if (!content.isConnected) {
                return;
            }

            content.innerHTML = renderError();

            content.querySelector("[data-retry-timetable]")
                ?.addEventListener("click", load);
        }
    }

    await load();
}
