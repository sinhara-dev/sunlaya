
import {
    getStaffBookingsForDate
} from "../../../../../domain/booking/staff-booking-service.js";

import {
    renderSessionsView,
    renderSessionsLoading,
    renderSessionsError,
    renderSessions
} from "./sessions-view.js";

export function initializeSessions(container, {
    onSelectSession,
    onCancelBooking,
    onRescheduleBooking
} = {}) {
    if (!container) {
        throw new Error("Sessions container is required.");
    }

    container.innerHTML = renderSessionsView();

    const content = container.querySelector("[data-sessions-content]");
    const dateLabel = container.querySelector("[data-sessions-date]");

    let selectedDate = null;
    let currentData = null;
    let requestVersion = 0;
    let destroyed = false;

    async function showDate(date, {
        forceRefresh = false
    } = {}) {
        if (destroyed) {
            return;
        }

        selectedDate = date;

        const currentRequest = ++requestVersion;

        dateLabel.textContent = formatDate(date);
        renderSessionsLoading(content);

        try {
            const data = await getStaffBookingsForDate(date, {
                forceRefresh
            });

            if (
                destroyed ||
                currentRequest !== requestVersion
            ) {
                return;
            }

            currentData = data;

            renderSessions(content, date, data);

        } catch (error) {
            if (
                destroyed ||
                currentRequest !== requestVersion
            ) {
                return;
            }

            console.error("Failed to load staff bookings:", error);

            renderSessionsError(
                content,
                error.message || "Please try again."
            );
        }
    }

    function formatDate(date) {
        const parsed = new Date(`${date}T12:00:00`);

        return new Intl.DateTimeFormat("en", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(parsed);
    }

    function handleClick(event) {
        const retryButton = event.target.closest("[data-sessions-retry]");

        if (retryButton) {
            if (selectedDate) {
                showDate(selectedDate, {
                    forceRefresh: true
                });
            }

            return;
        }

        const refreshButton = event.target.closest("[data-sessions-refresh]");

        if (refreshButton) {
            if (selectedDate) {
                showDate(selectedDate, {
                    forceRefresh: true
                });
            }

            return;
        }

        // Do not intercept phone links inside booked cards.
        if (event.target.closest("a")) {
            return;
        }

        const actionButton = event.target.closest("[data-booking-action]");

        if (actionButton) {
            const bookingId = actionButton.dataset.bookingId;

            const booking = currentData?.bookings.find(item => {
                return (item.bookingId ?? item.id) === bookingId;
            });

            if (!booking) {
                return;
            }

            if (actionButton.dataset.bookingAction === "cancel") {
                onCancelBooking?.(booking);
            }

            if (actionButton.dataset.bookingAction === "reschedule") {
                onRescheduleBooking?.(booking);
            }

            return;
        }

        const sessionCard = event.target.closest("[data-session-id]");

        if (sessionCard) {
            const session = currentData?.sessions.find(item => {
                return item.id === sessionCard.dataset.sessionId;
            });

            if (!session || session.isBooked) {
                return;
            }

            onSelectSession?.(session, selectedDate);
        }
    }

    container.addEventListener("click", handleClick);

    return {
        showDate,

        refresh() {
            if (!selectedDate) {
                return Promise.resolve();
            }

            return showDate(selectedDate, {
                forceRefresh: true
            });
        },

        getSelectedDate() {
            return selectedDate;
        },

        getCurrentData() {
            return currentData;
        },

        destroy() {
            destroyed = true;
            requestVersion++;

            container.removeEventListener("click", handleClick);
        }
    };
}
