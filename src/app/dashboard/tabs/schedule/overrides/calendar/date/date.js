import { navigation } from "../../../../../../../foundation/navigation/navigation.js";

import {
    getSessionsForWeekday
} from "../../../../../../../domain/timetable/timetable-service.js";

import {
    getUpcomingOverrides,
    OVERRIDE_TYPES
} from "../../../../../../../domain/override/override-service.js";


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

import {
    renderCloseDayModal,
    initializeCloseDay
} from "./close-day/close-day.js";

function getWeekday(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day)
        .toLocaleDateString("en-US", { weekday: "long" })
        .toLowerCase();
}


export function renderDate() {
    const { params } = navigation.getCurrentRoute() ?? {};
    const date = params?.date;

    if (!date) {
        return `
            <section class="day-page">
                <p>Invalid date.</p>
            </section>
        `;
    }

    return `
        <section class="day-page">
            <div class="day-header">
                <div class="day-heading">
                    <h2 class="day-title">${date}</h2>

                    <p class="day-description">
                        Manage sessions scheduled for ${date}.
                    </p>
                </div>

                <div class="day-actions">
                    <div class="day-availability">
                        <span data-day-status class="day-status">
                            Loading...
                        </span>

                        <button
                            class="day-toggle-button"
                            type="button"
                            data-toggle-day
                            disabled
                        >
                            Close Day
                        </button>
                    </div>

                    <button
                        class="day-discard-overrides-button"
                        type="button"
                        data-discard-overrides
                        hidden
                        disabled
                    >
                        Discard Overrides
                    </button>                    

                    <button
                        class="day-add-session-button"
                        type="button"
                        data-open-add-session
                        disabled
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d="M12 5v14" />
                            <path d="M5 12h14" />
                        </svg>
                        <span>Add Session</span>
                    </button>
                </div>
            </div>

            <div data-day-content>
                ${renderSessionListSkeleton()}
            </div>

            ${renderAddSessionModal()}
            ${renderEditSessionModal()}
            ${renderDeleteSessionModal()}
            ${renderCloseDayModal()}
            ${renderDiscardOverridesModal()}

        </section>
    `;
}

async function getDateData(date) {
    const weekday = getWeekday(date);

    const [weekdaySessions, overrides] = await Promise.all([
        getSessionsForWeekday(weekday),
        getUpcomingOverrides()
    ]);

    const override = overrides.find(item => item.date === date);

    if (override?.type === OVERRIDE_TYPES.CLOSED) {
        const previousType = override.previousType;

        return {
            isClosed: true,
            hasOverride: true,
            overrideType: OVERRIDE_TYPES.CLOSED,
            sessions: previousType === OVERRIDE_TYPES.CUSTOM
                ? override.sessions ?? []
                : weekdaySessions
        };
    }

    if (override?.type === OVERRIDE_TYPES.CUSTOM) {
        return {
            isClosed: false,
            hasOverride: true,
            overrideType: OVERRIDE_TYPES.CUSTOM,
            sessions: override.sessions ?? []
        };
    }

    return {
        isClosed: false,
        hasOverride: false,
        overrideType: null,
        sessions: weekdaySessions
    };
}

export function initializeDate(container) {
    const content = container.querySelector("[data-day-content]");
    if (!content) {
        return;
    }

    const { params } = navigation.getCurrentRoute() ?? {};
    const date = params?.date;

    if (!date) {
        return;
    }

    const weekday = getWeekday(date);
    if (!weekday) {
        return;
    }

    const addButton = container.querySelector(
        "[data-open-add-session]"
    );

    const discardButton = container.querySelector(
        "[data-discard-overrides]"
    );

    const toggleDayButton = container.querySelector("[data-toggle-day]");
    const dayStatus = container.querySelector("[data-day-status]");

    let isClosed = false;

    const weekdayName = weekday.toLowerCase();

    let currentSessions = [];

    async function load() {
        content.innerHTML = renderSessionListSkeleton();

        addButton.disabled = true;
        toggleDayButton.disabled = true;

        try {
            const dateData = await getDateData(date);

            if (!content.isConnected) {
                return;
            }

            currentSessions = dateData.sessions;
            isClosed = dateData.isClosed;

            discardButton.hidden = !dateData.hasOverride;
            discardButton.disabled = !dateData.hasOverride;

            closeDayController?.setClosed(isClosed);
            toggleDayButton.dataset.state = isClosed ? "closed" : "open";

            content.innerHTML = renderSessionList(currentSessions, {
                isDisabled: isClosed
            });

            content.classList.toggle("day-content-closed", isClosed);

            dayStatus.textContent = isClosed ? "Closed" : "Open";
            dayStatus.classList.toggle("day-status-closed", isClosed);
            dayStatus.classList.toggle("day-status-open", !isClosed);

            addButton.disabled = isClosed;
            toggleDayButton.disabled = false;

            toggleDayButton.textContent = isClosed
                ? "Open Day"
                : "Close Day";

            toggleDayButton.dataset.state = isClosed ? "closed" : "open";

            loadSessionTrainerNames(content, currentSessions);

        } catch (error) {
            console.error("Unable to load date sessions:", error);

            if (!content.isConnected) {
                return;
            }

            currentSessions = [];
            content.innerHTML = renderSessionListError();

            dayStatus.textContent = "Unable to load";
            addButton.disabled = true;
            toggleDayButton.disabled = true;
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
            if (isClosed) {
                return;
            }

            const session = currentSessions.find(
                item => item.id === sessionId
            );

            if (session) {
                editSessionController.open(session);
            }
        },

        onDelete: sessionId => {
            if (isClosed) {
                return;
            }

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

    const closeDayController = initializeCloseDay(container, {
        date,
        onChanged: load
    });

    addButton?.addEventListener("click", () => {
        if (!isClosed) {
            addSessionController?.open();
        }
    });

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
        closeDayController?.cleanup();
    };

}