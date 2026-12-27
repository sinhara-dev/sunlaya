
import { navigation } from "../../../../../../foundation/navigation/navigation.js";

import {
    getSessionsForWeekday
} from "../../../../../../domain/timetable/timetable-service.js";

import {
    renderSessionList,
    renderSessionListSkeleton,
    renderSessionListError,
    initializeSessionList,
    loadSessionTrainerNames
} from "./session-list/session-list.js";

import {
    renderAddSessionModal,
    initializeAddSession
} from "./add-session/add-session.js";

import {
    renderEditSessionModal,
    initializeEditSession
} from "./session-list/edit-session/edit-session.js";

import {
    renderDeleteSessionModal,
    initializeDeleteSession
} from "./session-list/delete-session/delete-session.js";

const weekdays = {
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
    sunday: "Sunday"
};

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
                <div class="day-heading">
                    <h2 class="day-title">${weekdayName}</h2>

                    <p class="day-description">
                        Manage sessions scheduled for ${weekdayName}.
                    </p>
                </div>

                <button
                    class="day-add-session-button"
                    type="button"
                    data-open-add-session
                >
                    + Add Session
                </button>
            </div>

            <div data-day-content>
                ${renderSessionListSkeleton()}
            </div>

            ${renderAddSessionModal()}
            ${renderEditSessionModal()}
            ${renderDeleteSessionModal()}

        </section>
    `;
}

export async function initializeDay(container) {
    const content = container.querySelector("[data-day-content]");
    const addButton = container.querySelector(
        "[data-open-add-session]"
    );

    if (!content) {
        return;
    }

    const { params } = navigation.getCurrentRoute() ?? {};
    const weekday = params?.weekday;
    const weekdayName = weekdays[weekday];

    if (!weekdayName) {
        return;
    }

    let currentSessions = [];

    async function load() {
        content.innerHTML = renderSessionListSkeleton();

        try {
            const sessions = await getSessionsForWeekday(weekday);

            if (!content.isConnected) {
                return;
            }

            currentSessions = sessions;

            content.innerHTML = renderSessionList(sessions);

            loadSessionTrainerNames(content, sessions);
        } catch (error) {
            console.error("Unable to load weekday sessions:", error);

            if (!content.isConnected) {
                return;
            }

            currentSessions = [];
            content.innerHTML = renderSessionListError();
        }
    }

    const editSessionController = initializeEditSession(container, {
        weekday,
        weekdayName,
        onUpdated: load
    });

    const deleteSessionController = initializeDeleteSession(container, {
        weekday,
        onDeleted: load
    });

    const sessionListController = initializeSessionList(content, {
        onRetry: load,

        onEdit: sessionId => {
            const session = currentSessions.find(
                item => item.id === sessionId
            );

            if (session) {
                editSessionController.open(session);
            }
        },

        onDelete: sessionId => {
            const session = currentSessions.find(
                item => item.id === sessionId
            );

            if (session) {
                deleteSessionController.open(session);
            }
        }
    });

    const addSessionController = initializeAddSession(container, {
        weekday,
        weekdayName,
        onSaved: load
    });

    addButton?.addEventListener("click", addSessionController?.open);

    load();

    return () => {
        addButton?.removeEventListener(
            "click",
            addSessionController?.open
        );

        sessionListController.cleanup();
        addSessionController?.cleanup();
        editSessionController?.cleanup();
        deleteSessionController.cleanup();
    };
}
