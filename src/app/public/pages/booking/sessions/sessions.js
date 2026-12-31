import {
    getAvailableTrainers
} from "../../../../../domain/trainer/trainer-service.js";

import {
    renderSessions,
    renderSessionsEmpty,
    renderSessionsError
} from "./sessions-view.js";

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function sessionsOverlap(first, second) {
    if (
        !first.startTime ||
        !first.endTime ||
        !second.startTime ||
        !second.endTime
    ) {
        return false;
    }

    return (
        timeToMinutes(first.startTime) < timeToMinutes(second.endTime) &&
        timeToMinutes(first.endTime) > timeToMinutes(second.startTime)
    );
}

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

        try {
            const trainerMap = await getTrainerMap();

            if (destroyed || currentRequestId !== requestId) {
                return;
            }

            const bookedSessions = (dateData.bookedSessions ?? [])
                .filter(session => session.status === "CONFIRMED");

            currentSessions = sessions.map(session => {
                const matchingBooking = bookedSessions.find(bookedSession =>
                    bookedSession.id === session.id
                );

                const overlappingBooking = bookedSessions.find(bookedSession =>
                    bookedSession.trainerId === session.trainerId &&
                    sessionsOverlap(session, bookedSession)
                );

                return {
                    ...session,
                    trainerName: trainerMap.get(session.trainerId) ?? "Unavailable",
                    isBooked: Boolean(matchingBooking),
                    isUnavailable: Boolean(overlappingBooking)
                };
            });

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

    function markSessionBooked(booking) {
        if (
            destroyed ||
            !booking ||
            booking.date !== currentDate
        ) {
            return false;
        }

        let updated = false;

        currentSessions.forEach(session => {
            if (
                session.trainerId !== booking.trainerId ||
                !sessionsOverlap(session, booking)
            ) {
                return;
            }

            session.isUnavailable = true;

            if (session.id === booking.sessionId) {
                session.isBooked = true;
            }

            updated = true;
        });

        if (!updated) {
            return false;
        }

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

        if (
            !session ||
            session.isBooked ||
            session.isUnavailable ||
            !currentDate
        ) {
            return;
        }

        selectedSessionId = sessionId;

        container.innerHTML = renderSessions({
            sessions: currentSessions,
            selectedSessionId
        });

        // Check whether any other overlapping session is still enabled.
        const hasEnabledOverlappingSession = currentSessions.some(item => {
            if (
                item.id === session.id ||
                item.trainerId !== session.trainerId
            ) {
                return false;
            }

            return (
                !item.isBooked &&
                !item.isUnavailable &&
                sessionsOverlap(session, item)
            );
        });

        onSessionSelect({
            date: currentDate,
            session: {
                ...session,
                requiresFreshAvailabilityCheck:
                    hasEnabledOverlappingSession
            }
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