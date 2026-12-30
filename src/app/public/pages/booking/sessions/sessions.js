import {
    getAvailableTrainers
} from "../../../../../domain/trainer/trainer-service.js";

import {
    renderSessions,
    renderSessionsEmpty,
    renderSessionsError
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
    let requestId = 0;
    let destroyed = false;
    let trainersPromise = null;
    let selectedSessionId = null;

    function getTrainerMap() {
        if (!trainersPromise) {
            trainersPromise = getAvailableTrainers()
                .then(trainers => new Map(
                    trainers.map(trainer => [trainer.id, trainer.name])
                ))
                .catch(error => {
                    trainersPromise = null;
                    throw error;
                });
        }

        return trainersPromise;
    }

    async function showDate(date, dateData) {
        const currentRequestId = ++requestId;

        currentDate = date;
        currentSessions = [];

        if (!dateData) {
            container.innerHTML = renderSessionsEmpty(
                "Session information is unavailable. Please select another date."
            );
            return;
        }

        const sessions = (dateData.sessions ?? [])
            .filter(session => session.status === "ACTIVE");

        if (sessions.length === 0) {
            container.innerHTML = renderSessionsEmpty(
                "No sessions are scheduled for this date."
            );
            return;
        }

        const bookedSessionIds = new Set(
            (dateData.bookedSessions ?? []).map(session => session.id)
        );

        try {
            const trainerMap = await getTrainerMap();

            if (destroyed || currentRequestId !== requestId) {
                return;
            }

            currentSessions = sessions.map(session => ({
                ...session,
                trainerName: trainerMap.get(session.trainerId) ?? "Unavailable",
                isBooked: bookedSessionIds.has(session.id)
            }));

            selectedSessionId = null;

            container.innerHTML = renderSessions({
                sessions: currentSessions,
                selectedSessionId
            });
        } catch (error) {
            if (destroyed || currentRequestId !== requestId) {
                return;
            }

            console.error("Failed to load session trainers:", error);

            container.innerHTML = renderSessionsError(
                "Unable to load session details. Please try again."
            );
        }
    }

    function markSessionBooked(sessionId) {
        if (destroyed || !sessionId) {
            return false;
        }

        const session = currentSessions.find(
            item => item.id === sessionId
        );

        if (!session || session.isBooked) {
            return false;
        }

        session.isBooked = true;
        selectedSessionId = null;

        container.innerHTML = renderSessions({
            sessions: currentSessions,
            selectedSessionId
        });

        return true;
    }

    function handleSessionClick(event) {
        const button = event.target.closest("[data-session-id]");

        if (
            !button ||
            !container.contains(button) ||
            button.disabled
        ) {
            return;
        }

        const sessionId = button.dataset.sessionId;

        const session = currentSessions.find(
            item => item.id === sessionId
        );

        if (!session || session.isBooked || !currentDate) {
            return;
        }

        selectedSessionId = sessionId;

        container.innerHTML = renderSessions({
            sessions: currentSessions,
            selectedSessionId
        });

        onSessionSelect({
            date: currentDate,
            session
        });
    }

    container.addEventListener("click", handleSessionClick);

    function cleanup() {
        destroyed = true;
        requestId++;

        container.removeEventListener("click", handleSessionClick);

        currentDate = null;
        currentSessions = [];
        selectedSessionId = null;

        container.innerHTML = "";
    }

    return {
        showDate,
        markSessionBooked,
        cleanup
    };
}