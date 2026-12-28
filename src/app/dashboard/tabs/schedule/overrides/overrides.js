import {
    renderCalendar,
    initializeCalendar
} from "./calendar/calendar.js";


export function renderOverrides() {
    return `
        <section class="overrides">

            <div class="overrides-header">
                <h2 class="overrides-title">Date Overrides</h2>

                <p class="overrides-description">
                    Manage availability and sessions for specific dates.
                </p>
            </div>

            <div class="overrides-sections">
                ${renderCalendar()}
            </div>

        </section>
    `;
}


export function initializeOverrides(container) {
    return initializeCalendar(container);
}