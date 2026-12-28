import {
    getWeeklyTimetable,
    WEEKDAYS
} from "../../../../../../domain/timetable/timetable-service.js";

import {
    getUpcomingOverrides,
    OVERRIDE_TYPES
} from "../../../../../../domain/override/override-service.js";


const CALENDAR_DAYS = 30;

const WEEKDAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
];


function getDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function generateCalendarDates() {
    const today = new Date();

    today.setHours(0, 0, 0, 0);

    return Array.from({ length: CALENDAR_DAYS }, (_, index) => {
        const date = new Date(today);

        date.setDate(today.getDate() + index);

        return {
            date: getDateString(date),
            day: date.getDate(),
            weekday: WEEKDAY_NAMES[date.getDay()],
            month: date.toLocaleDateString("en", {
                month: "short"
            }),
            isToday: index === 0
        };
    });
}


function renderSkeleton(dates) {
    return `
        <div class="override-calendar-list">
            ${dates.map(date => `
                <div class="override-calendar-day override-calendar-day-skeleton">

                    <div class="override-calendar-date">
                        <div class="override-calendar-date-number">
                            ${date.day}
                        </div>

                        <div class="override-calendar-date-month">
                            ${date.month}
                        </div>
                    </div>

                    <div class="override-calendar-day-content">
                        <div class="override-calendar-skeleton-line skeleton-weekday"></div>
                        <div class="override-calendar-skeleton-line skeleton-status"></div>
                    </div>

                    <div class="override-calendar-skeleton-indicator"></div>

                </div>
            `).join("")}
        </div>
    `;
}


function renderError() {
    return `
        <div class="override-calendar-error">
            <p>Unable to load calendar availability.</p>

            <button
                type="button"
                data-retry-calendar
            >
                Try again
            </button>
        </div>
    `;
}


function getDateStatus(date, timetable, overridesByDate) {
    const override = overridesByDate.get(date.date);

    // Explicitly closed date.
    if (override?.type === OVERRIDE_TYPES.CLOSED) {
        return {
            type: "closed",
            label: "Closed",
            description: "This date has been closed.",
            sessionCount: 0
        };
    }

    let sessions;

    // Custom sessions replace the recurring timetable.
    if (override?.type === OVERRIDE_TYPES.CUSTOM) {
        sessions = override.sessions ?? [];
    } else {
        // Normal dates and reopened dates use the weekly timetable.
        const weekday = date.weekday.toLowerCase();

        sessions = timetable[weekday] ?? [];
    }

    if (sessions.length === 0) {
        return {
            type: "none",
            label: "No sessions",
            description: "No sessions are scheduled for this date.",
            sessionCount: 0
        };
    }

    return {
        type: "scheduled",
        label: "Sessions scheduled",
        description: `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"} available`,
        sessionCount: sessions.length
    };
}


function renderCalendarDays(dates, timetable, overrides) {
    const overridesByDate = new Map(
        overrides.map(override => [override.date, override])
    );

    return `
        <div class="override-calendar-list">

            ${dates.map(date => {
                const status = getDateStatus(
                    date,
                    timetable,
                    overridesByDate
                );

                return `
                    <button
                        type="button"
                        class="override-calendar-day override-calendar-day-${status.type}"
                        data-overrideDate="${date.date}"
                        aria-label="${date.weekday}, ${date.day} ${date.month}: ${status.label}"
                    >

                        <div class="override-calendar-date">
                            <div class="override-calendar-date-number">
                                ${date.day}
                            </div>

                            <div class="override-calendar-date-month">
                                ${date.month}
                            </div>
                        </div>

                        <div class="override-calendar-day-content">

                            <div class="override-calendar-weekday">
                                ${date.weekday}

                                ${date.isToday ? `
                                    <span class="override-calendar-today">
                                        Today
                                    </span>
                                ` : ""}
                            </div>

                            <div class="override-calendar-status">
                                ${status.label}
                            </div>

                            <div class="override-calendar-description">
                                ${status.description}
                            </div>

                        </div>

                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            class="lucide lucide-chevron-right preview-icon"
                        >
                            <path d="m9 18 6-6-6-6" />
                        </svg>                        

                    </button>
                `;
            }).join("")}

        </div>
    `;
}


export function renderCalendar() {
    const dates = generateCalendarDates();

    return `
        <div class="override-calendar">

            <div
                class="override-calendar-content"
                data-calendar-content
            >
                ${renderSkeleton(dates)}
            </div>

        </div>
    `;
}


export async function initializeCalendar(container) {
    const content = container.querySelector("[data-calendar-content]");

    if (!content) {
        return;
    }

    const dates = generateCalendarDates();

    async function load() {
        content.innerHTML = renderSkeleton(dates);

        try {
            const [timetable, overrides] = await Promise.all([
                getWeeklyTimetable(),
                getUpcomingOverrides()
            ]);

            if (!content.isConnected) {
                return;
            }

            const calendar = renderCalendarDays(
                dates,
                timetable,
                overrides
            );

            content.innerHTML = calendar;

        } catch (error) {
            console.error("Unable to load override calendar:", error);

            if (!content.isConnected) {
                return;
            }

            content.innerHTML = renderError();

            content.querySelector("[data-retry-calendar]")
                ?.addEventListener("click", load);
        }
    }

    await load();
}
