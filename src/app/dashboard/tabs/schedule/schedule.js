
import { navigation } from "../../../../foundation/navigation/navigation.js";

import {
    renderTimetable,
    initializeTimetable
} from "./timetable/timetable.js";

import {
    renderDay,
    initializeDay
} from "./timetable/day/day.js";

import {
    renderOverrides,
    initializeOverrides
} from "./overrides/overrides.js";
import { initializeDate, renderDate } from "./overrides/calendar/date/date.js";

function getScheduleView() {
    const currentRoute = navigation.getCurrentRoute();

    switch (currentRoute?.route) {
        case "/app/schedule/weekday-editor":
            return "weekday-editor";

        case "/app/schedule/overrides":
            return "overrides";

        case "/app/schedule/overrides/date-editor":
            return "date-editor";

        case "/app/schedule/timetable":
            return "timetable";

        default:
            return "schedule";
    }
}

function icon(name) {
    const icons = {
        refresh:`
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-ccw preview-icon">
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
            </svg>        
        `,
        day:`
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-1 preview-icon">
                <path d="M11 13h1v4" />
                <path d="M16 2v3" />
                <path d="M3 9h18" />
                <path d="M8 2v3" />
                <rect x="3" y="3" width="18" height="18" rx="2" />
            </svg>        
        `,
        "chevron-right": `
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right preview-icon">
                <path d="m9 18 6-6-6-6" />
            </svg>        
        `
    };

    return icons[name];
}


export function renderSchedule() {
    const view = getScheduleView();

    let content;

    switch (view) {
        case "weekday-editor":
            content = renderDay();
            break;

        case "timetable":
            content = renderTimetable();
            break;

        case "overrides":
            content = renderOverrides();
            break;

        case "date-editor":
            content = renderDate();
            break;

        default:
            content = `
                <div class="schedule-view">

                    <div class="schedule-view-header">
                        <h2>Schedule</h2>
                        <p>Manage your weekly timetable and specific date availability.</p>
                    </div>

                    <div class="schedule-view-menus">

                        <a
                            href="/app/schedule/timetable"
                            class="schedule-menu-card"
                            data-route="/app/schedule/timetable"
                        >
                            <div class="schedule-menu-icon">
                                ${icon("refresh")}
                            </div>

                            <div class="schedule-menu-content">
                                <h3>Weekly Timetable</h3>
                                <p>Manage recurring sessions for each weekday.</p>
                            </div>

                            <div class="schedule-menu-arrow">
                                ${icon("chevron-right")}
                            </div>
                        </a>

                        <a
                            href="/app/schedule/overrides"
                            class="schedule-menu-card"
                            data-route="/app/schedule/overrides"
                        >
                            <div class="schedule-menu-icon">
                                ${icon("day")}
                            </div>

                            <div class="schedule-menu-content">
                                <h3>Date Overrides</h3>
                                <p>Manage availability and sessions for specific dates.</p>
                            </div>

                            <div class="schedule-menu-arrow">
                                ${icon("chevron-right")}
                            </div>
                        </a>

                    </div>
                </div>
            `;
            break;
    }

    return `
        <section class="schedule-page">
            ${content}
        </section>
    `;
}

export function initializeSchedule(container) {
    const view = getScheduleView();

    switch (view) {
        case "weekday-editor":
            return initializeDay(container);

        case "timetable":
            return initializeTimetable(container);

        case "overrides":
            return initializeOverrides(container);

        case "date-editor":
            return initializeDate(container);            

        default:
            return {
                cleanup() {}
            };
    }
}
