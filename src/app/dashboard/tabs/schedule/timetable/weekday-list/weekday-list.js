
import { navigation } from "../../../../../../foundation/navigation/navigation.js";

const weekdays = [
    { id: "monday", name: "Monday" },
    { id: "tuesday", name: "Tuesday" },
    { id: "wednesday", name: "Wednesday" },
    { id: "thursday", name: "Thursday" },
    { id: "friday", name: "Friday" },
    { id: "saturday", name: "Saturday" },
    { id: "sunday", name: "Sunday" }
];

let navigationListenerInitialized = false;

function handleWeekdayClick(event) {
    const button = event.target.closest("[data-weekday]");

    if (!button) {
        return;
    }

    navigation.navigate("/app/schedule/weekday-editor", {
        weekday: button.dataset.weekday
    });
}

function initializeNavigationListener() {
    if (navigationListenerInitialized) {
        return;
    }

    document.addEventListener("click", handleWeekdayClick);

    navigationListenerInitialized = true;
}

export function renderWeekdayList(timetable) {
    initializeNavigationListener();

    return `
        <div class="weekday-list">
            ${weekdays.map(day => {
                const sessions = timetable[day.id] ?? [];

                return `
                    <button
                        class="weekday-item"
                        type="button"
                        data-weekday="${day.id}"
                    >
                        <span class="weekday-name">
                            ${day.name}
                        </span>

                        <span class="weekday-meta">
                            <span class="weekday-session-count">
                                ${sessions.length}
                                ${sessions.length === 1 ? "session" : "sessions"}
                            </span>

                            <span class="weekday-arrow" aria-hidden="true">
                                ›
                            </span>
                        </span>
                    </button>
                `;
            }).join("")}
        </div>
    `;
}
