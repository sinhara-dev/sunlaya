
import {
    renderSessions,
    renderSessionsEmpty
} from "./sessions-view.js";


export function initializeBookingSessions(container, onSessionSelect) {
    if (!container) {
        throw new Error("Sessions container is required.");
    }

    if (typeof onSessionSelect !== "function") {
        throw new Error("Session selection callback is required.");
    }

    let currentDate = null;
    let currentSessions = [];


    // ----------------------------------------------
    // Render selected date sessions
    // ----------------------------------------------

    function showDate(date, dateData) {
        currentDate = date;

        if (!dateData) {
            currentSessions = [];
            container.innerHTML = renderSessionsEmpty(
                "Session information is unavailable. Please select another date."
            );
            return;
        }

        const sessions = dateData.sessions ?? [];
        const bookedSessions = dateData.bookedSessions ?? [];

        currentSessions = sessions
            .filter(session => session.status === "ACTIVE")
            .map(session => ({
                ...session,
                isBooked: bookedSessions.some(
                    bookedSession => bookedSession.id === session.id
                )
            }));

        container.innerHTML = renderSessions({
            date,
            sessions: currentSessions
        });
    }


    // ----------------------------------------------
    // Session selection
    // ----------------------------------------------

    function handleSessionClick(event) {
        const button = event.target.closest("[data-session-id]");

        if (!button || !container.contains(button) || button.disabled) {
            return;
        }

        const sessionId = button.dataset.sessionId;

        const session = currentSessions.find(
            item => item.id === sessionId
        );

        if (!session || session.isBooked || !currentDate) {
            return;
        }

        onSessionSelect({
            date: currentDate,
            session
        });
    }


    // ----------------------------------------------
    // Initialization
    // ----------------------------------------------

    container.addEventListener("click", handleSessionClick);


    // ----------------------------------------------
    // Cleanup
    // ----------------------------------------------

    function cleanup() {
        container.removeEventListener("click", handleSessionClick);

        currentDate = null;
        currentSessions = [];
        container.innerHTML = "";
    }


    return {
        showDate,
        cleanup
    };
}
