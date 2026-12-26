
import { navigation } from "../../../../foundation/navigation/navigation.js";

import {
    renderTimetable,
    initializeTimetable
} from "./timetable/timetable.js";

import {
    renderDay,
    initializeDay
} from "./timetable/day/day.js";

export function renderSchedule() {
    const currentRoute = navigation.getCurrentRoute();

    let content;

    switch (currentRoute?.route) {
        case "/app/schedule/weekday-editor":
            content = renderDay();
            break;

        default:
            content = renderTimetable();
            break;
    }

    return `
        <section class="schedule-page">
            ${content}
        </section>
    `;
}

export function initializeSchedule(container) {
    const currentRoute = navigation.getCurrentRoute();

    switch (currentRoute?.route) {
        case "/app/schedule/weekday-editor":
            return initializeDay(container);

        default:
            return initializeTimetable(container);
    }
}
