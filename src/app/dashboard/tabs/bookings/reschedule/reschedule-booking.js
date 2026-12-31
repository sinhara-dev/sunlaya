import {
    getStaffBookingsForDate,
    rescheduleStaffBooking
} from "../../../../../domain/booking/staff-booking-service.js";

import {
    renderRescheduleBookingModal,
    renderCurrentBooking,
    renderRescheduleSessions,
    renderRescheduleLoading
} from "./reschedule-booking-view.js";

function getTodayDate() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

export function initializeRescheduleBooking({
    onRescheduled
} = {}) {
    const root = document.createElement("div");

    root.innerHTML = renderRescheduleBookingModal();

    document.body.appendChild(root);

    const backdrop = root.querySelector(
        "[data-reschedule-backdrop]"
    );

    const currentContainer = root.querySelector(
        "[data-reschedule-current]"
    );

    const dateInput = root.querySelector(
        "[data-reschedule-date]"
    );

    const sessionsContainer = root.querySelector(
        "[data-reschedule-sessions]"
    );

    const sessionCount = root.querySelector(
        "[data-reschedule-session-count]"
    );

    const errorContainer = root.querySelector(
        "[data-reschedule-error]"
    );

    const confirmButton = root.querySelector(
        "[data-reschedule-confirm]"
    );

    let selectedBooking = null;
    let availableSessions = [];
    let selectedSession = null;
    let requestVersion = 0;
    let isLoading = false;
    let isSaving = false;
    let destroyed = false;

    dateInput.min = getTodayDate();

    function clearError() {
        errorContainer.textContent = "";
        errorContainer.hidden = true;
    }

    function showError(message) {
        errorContainer.textContent = message;
        errorContainer.hidden = false;
    }

    function updateConfirmButton() {
        confirmButton.disabled = (
            !selectedSession ||
            isLoading ||
            isSaving
        );
    }

    function clearSelectedSession() {
        selectedSession = null;

        sessionsContainer
            .querySelectorAll("[data-reschedule-session-index]")
            .forEach(button => {
                button.classList.remove("selected");
                button.setAttribute("aria-pressed", "false");
            });

        updateConfirmButton();
    }

    async function loadSessions(date) {
        const currentRequest = ++requestVersion;

        selectedSession = null;
        availableSessions = [];

        clearError();
        updateConfirmButton();

        sessionCount.textContent = "";
        sessionsContainer.innerHTML = renderRescheduleLoading();

        isLoading = true;
        updateConfirmButton();

        try {
            const data = await getStaffBookingsForDate(date, {
                forceRefresh: true
            });

            if (
                destroyed ||
                currentRequest !== requestVersion ||
                backdrop.hidden
            ) {
                return;
            }

            availableSessions = (data.sessions ?? [])
                .filter(session => !session.isBooked);

            sessionsContainer.innerHTML =
                renderRescheduleSessions(availableSessions);

            sessionCount.textContent =
                `${availableSessions.length} available`;
        } catch (error) {
            if (
                destroyed ||
                currentRequest !== requestVersion
            ) {
                return;
            }

            console.error(
                "[Bookings] Could not load reschedule sessions.",
                error
            );

            sessionsContainer.innerHTML = `
                <div class="reschedule-booking-load-error">
                    Unable to load sessions.
                    <button
                        type="button"
                        data-reschedule-retry
                    >
                        Try again
                    </button>
                </div>
            `;
        } finally {
            if (currentRequest === requestVersion) {
                isLoading = false;
                updateConfirmButton();
            }
        }
    }

    function open(booking) {
        if (destroyed || !booking) {
            return;
        }

        const bookingId = booking.bookingId ?? booking.id;

        if (!bookingId) {
            return;
        }

        selectedBooking = booking;
        selectedSession = null;
        availableSessions = [];

        clearError();

        currentContainer.innerHTML =
            renderCurrentBooking(booking);

        dateInput.value = (
            booking.date >= dateInput.min
                ? booking.date
                : dateInput.min
        );

        backdrop.hidden = false;

        loadSessions(dateInput.value);
    }

    function close() {
        if (isSaving) {
            return;
        }

        requestVersion++;

        backdrop.hidden = true;

        selectedBooking = null;
        selectedSession = null;
        availableSessions = [];

        isLoading = false;

        clearError();
        updateConfirmButton();
    }

    function handleDateChange() {
        const date = dateInput.value;

        clearSelectedSession();

        if (!date || date < dateInput.min) {
            showError("Choose today or a future date.");
            sessionsContainer.innerHTML = "";
            sessionCount.textContent = "";
            return;
        }

        loadSessions(date);
    }

    function handleSessionClick(event) {
        const button = event.target.closest(
            "[data-reschedule-session-index]"
        );

        if (!button || !sessionsContainer.contains(button)) {
            return;
        }

        const index = Number(button.dataset.rescheduleSessionIndex);
        const session = availableSessions[index];

        if (!session || isLoading || isSaving) {
            return;
        }

        selectedSession = session;

        sessionsContainer
            .querySelectorAll("[data-reschedule-session-index]")
            .forEach(item => {
                const isSelected = item === button;

                item.classList.toggle("selected", isSelected);
                item.setAttribute(
                    "aria-pressed",
                    String(isSelected)
                );
            });

        clearError();
        updateConfirmButton();
    }

    async function handleConfirm() {
        if (
            isSaving ||
            isLoading ||
            !selectedBooking ||
            !selectedSession
        ) {
            return;
        }

        const bookingId =
            selectedBooking.bookingId ??
            selectedBooking.id;

        const destinationDate = dateInput.value;

        if (!bookingId || !destinationDate) {
            showError("Booking or destination details are missing.");
            return;
        }

        isSaving = true;
        updateConfirmButton();
        clearError();

        try {
            await rescheduleStaffBooking({
                bookingId,
                destinationDate,
                destinationSession: selectedSession
            });

            const oldDate = selectedBooking.date;

            backdrop.hidden = true;

            selectedBooking = null;
            selectedSession = null;
            availableSessions = [];

            try {
                await onRescheduled?.({
                    oldDate,
                    destinationDate
                });
            } catch (error) {
                console.error(
                    "[Bookings] Booking rescheduled, but the view could not refresh.",
                    error
                );
            }
        } catch (error) {
            console.error(
                "[Bookings] Could not reschedule booking.",
                error
            );

            showError(
                error.message ||
                "Unable to reschedule this booking. Please try again."
            );
        } finally {
            isSaving = false;
            updateConfirmButton();
        }
    }

    function handleRetry(event) {
        if (event.target.closest("[data-reschedule-retry]")) {
            loadSessions(dateInput.value);
        }
    }

    function handleCloseClick() {
        close();
    }

    function handleBackdropClick(event) {
        if (event.target === backdrop) {
            close();
        }
    }

    function handleKeydown(event) {
        if (event.key === "Escape" && !backdrop.hidden) {
            close();
        }
    }

    dateInput.addEventListener("change", handleDateChange);

    sessionsContainer.addEventListener(
        "click",
        handleSessionClick
    );

    sessionsContainer.addEventListener(
        "click",
        handleRetry
    );

    confirmButton.addEventListener(
        "click",
        handleConfirm
    );

    backdrop.addEventListener(
        "click",
        handleBackdropClick
    );

    root.querySelectorAll("[data-reschedule-close]")
        .forEach(button => {
            button.addEventListener("click", handleCloseClick);
        });

    document.addEventListener("keydown", handleKeydown);

    return {
        open,
        close,

        destroy() {
            if (destroyed) {
                return;
            }

            destroyed = true;
            requestVersion++;

            dateInput.removeEventListener(
                "change",
                handleDateChange
            );

            sessionsContainer.removeEventListener(
                "click",
                handleSessionClick
            );

            sessionsContainer.removeEventListener(
                "click",
                handleRetry
            );

            confirmButton.removeEventListener(
                "click",
                handleConfirm
            );

            backdrop.removeEventListener(
                "click",
                handleBackdropClick
            );

            root.querySelectorAll("[data-reschedule-close]")
                .forEach(button => {
                    button.removeEventListener(
                        "click",
                        handleCloseClick
                    );
                });

            document.removeEventListener("keydown", handleKeydown);

            root.remove();
        }
    };
}
